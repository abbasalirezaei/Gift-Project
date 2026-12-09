import { WorkspaceNav } from '../../workspace-nav';
import { translator } from '../../../account/language';
import { browserLanguage, interfaceLanguage } from '../../../interface-language';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { giftApi, type Celebration } from '../../../data';
import { sessionHeaders } from '../../../session';
import { formatCreationAmount } from '../../../create/quote';
import { ManagementControls } from './management-controls';
import { TeamControls } from './team-controls';
import { MediaAttachment } from '../../../media/attachment';
import { UpgradeOffer } from './upgrade-offer';
import { PanelPreview } from './panel-preview';
import '../../dashboard.css';
import './management-panel.css';

export async function generateMetadata() {
  const headers = await sessionHeaders();
  const t = translator(headers ? await interfaceLanguage(headers) : await browserLanguage());
  return { title: t('مدیریت جشن | هم‌هدیه', 'Manage celebration | Hamhediyeh'), robots: { index: false } };
}

type ManagedCelebration = Celebration & {
  managementRole: 'OWNER' | 'CO_ADMIN';
  status: string;
  visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
  messageCount: number;
  contributionCount: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  archivedAt: string | null;
  recipientPreview: Pick<Celebration, 'messagePage' | 'gifts'>;
};
type Purchase = { plan: { name: string }; amount: string; currency: string; status: string; testCheckout: boolean };
export default async function ManageCard({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ result?: string; messagePage?: string }>;
}) {
  const { slug } = await params;
  const encoded = encodeURIComponent(slug);
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const visibilityText = { PUBLIC: t("عمومی", "Public"), UNLISTED: t("فقط با پیوند", "Anyone with the link"), PRIVATE: t("خصوصی", "Private") };
  const statusText: Record<string, string> = { DRAFT: t("پیش‌نویس", "Draft"), ACTIVE: t("منتشرشده", "Published"), PAUSED: t("متوقف‌شده", "Paused"), CLOSED: t("بسته‌شده", "Closed"), ARCHIVED: t("بایگانی‌شده", "Archived") };
  const quantity = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale === 'fa-IR' ? 'fa-IR-u-ca-persian' : locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
  const localDate = (value?: string | null) => value ? <time dateTime={value}>{date.format(new Date(value))}</time> : t('تنظیم نشده', 'Not set');
  const detailEndpoint = `owner/celebrations/${encoded}`;
  const endpoint = `${detailEndpoint}/checkout`;
  const response = await giftApi(detailEndpoint, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main><p role="alert"> {t("دریافت اطلاعات جشن ممکن نشد.", "Could not load celebration details.")} </p><Link href="/dashboard"> {t("داشبورد", "Dashboard")} </Link></main>;
  const record: ManagedCelebration = await response.json();
  const { managementRole, status, visibility, contributionCount, messageCount, recipientPreview, ...host } = record;
  const owner = managementRole === 'OWNER';
  const closed = status === 'CLOSED' || status === 'ARCHIVED';
  const checkout = owner ? await giftApi(endpoint, { headers }).catch(() => null) : null;
  const checkoutData: { purchase: Purchase | null } | null = checkout?.ok ? await checkout.json() : null;
  const purchase = checkoutData?.purchase;
  const designHref = `/dashboard/design/${encoded}`;
  const publicHref = status === 'ACTIVE' && visibility !== 'PRIVATE' && (!record.expiresAt || new Date(record.expiresAt) > new Date())
    ? `/celebrations/${encoded}` : null;
  const displayStatus = record.archivedAt ? 'ARCHIVED' : status;
  const recipientName = host.appearance?.recipient || host.beneficiary?.displayName;
  const recipient: Celebration = { ...host, messagePage: recipientPreview?.messagePage, gifts: recipientPreview?.gifts };

  async function settle() {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const result = await giftApi(endpoint, { method: 'POST', headers }).catch(() => null);
    redirect(`/dashboard/manage/${encoded}?result=${result?.ok ? 'saved' : 'error'}#plan`);
  }
  async function loadMore(audience: 'host' | 'recipient', cursor: string) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers || (audience !== 'host' && audience !== 'recipient')) return null;
    const query = new URLSearchParams({ cursor, audience });
    const result = await giftApi(`${detailEndpoint}/messages?${query}`, { headers }).catch(() => null);
    return result?.ok ? result.json() : null;
  }
  const query = await searchParams;

  return (
    <main className="manage-panel manage-workspace" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
      <WorkspaceNav locale={locale} />
    <header className="manage-header manage-screen">
        <div className="manage-header-identity">
          <Link className="manage-back" href="/dashboard"><span aria-hidden="true">{locale === 'en-US' ? '←' : '→'}</span> {t("همهٔ جشن‌های من", "All my celebrations")}</Link>
          <div className="manage-title-row">
            <h1 dir="auto">{host.appearance?.title || host.title}</h1>
            <p className="manage-status" data-status={displayStatus}>{statusText[displayStatus] ?? displayStatus} · {visibilityText[visibility]} · {owner ? t("میزبان", "Host") : t("هم‌مدیر", "Co-admin")}</p>
          </div>
        </div>
        {!closed && <Link className="button button-primary" href={`/dashboard/preview/${encoded}`}>
          {status === 'DRAFT' ? t('پیش‌نمایش و انتشار', 'Preview and publish') : t('پیش‌نمایش کارت', 'Preview card')}
        </Link>}
      </header>
      <nav className="manage-page-nav manage-screen" aria-label={t("بخش‌های مدیریت جشن", "Celebration management sections")}>
        <a href="#overview">{t("نمای کلی", "Overview")}</a>
        <a href="#preview">{t("پیش‌نمایش", "Preview")}</a>
        <a href="#messages">{t("پیام‌ها", "Messages")}</a>
        <a href="#design">{t("طرح و جلد", "Design and cover")}</a>
        <a href="#recipient">{t("گیرنده", "Recipient")}</a>
        {(!closed || (owner && !record.archivedAt)) && <a href="#controls">{t("تنظیمات جشن", "Celebration settings")}</a>}
        {owner && <a href="#team">{t("تیم مدیریت", "Management team")}</a>}
        {owner && <a href="#plan">{t("وضعیت پلن", "Plan status")}</a>}
      </nav>
      <div className="manage-layout">
        <div className="manage-content">
          <section className="manage-section manage-screen" id="overview" aria-labelledby="manage-overview-title">
            <h2 id="manage-overview-title"> {t("نمای کلی", "Overview")} </h2>
            <dl className="manage-metrics">
              <div><dt> {t("پیام قابل مشاهده برای میزبان", "Messages visible to the host")} </dt><dd>{quantity.format(messageCount)}</dd></div>
              <div><dt> {t("مشارکت تأییدشده", "Confirmed contributions")} </dt><dd>{quantity.format(contributionCount)}</dd></div>
              <div><dt> {t("پایان خودکار", "Automatic close")} </dt><dd>{localDate(record.expiresAt)}</dd></div>
            </dl>
            <dl className="manage-overview-dates">
              <div><dt> {t("ایجاد جشن", "Created")} </dt><dd>{localDate(record.createdAt)}</dd></div>
              <div><dt> {t("آخرین تغییر جشن", "Last updated")} </dt><dd>{localDate(record.updatedAt)}</dd></div>
              {record.archivedAt && <div><dt> {t("زمان بایگانی", "Archived on")} </dt><dd>{localDate(record.archivedAt)}</dd></div>}
            </dl>
            <nav className="manage-links" aria-label={t("دسترسی سریع", "Quick links")}>
              {!closed && <Link href={designHref}> {t("ویرایش طرح", "Edit design")} </Link>}
              {publicHref && <Link href={publicHref}> {t("مشاهدهٔ صفحهٔ عمومی", "View public page")} </Link>}
              <Link href={`/dashboard/manage/${encoded}/messages`}> {t("مدیریت پیام‌ها", "Manage messages")} </Link>
            </nav>
            <details className="manage-tools">
              <summary>{t('ابزارهای مدیریت جشن', 'Celebration tools')}</summary>
              <nav className="manage-links" aria-label={t('ابزارهای مدیریت جشن', 'Celebration tools')}>
              <Link href={`/dashboard/manage/${encoded}/participants`}> {t("اعضای جشن", "Celebration members")} </Link>
              <Link href={`/dashboard/manage/${encoded}/contributions`}> {t("مشارکت‌ها", "Contributions")} </Link>
              <Link href={`/dashboard/manage/${encoded}/finances`}> {t("خلاصهٔ مالی", "Financial summary")} </Link>
              {!closed && <>
                <Link href={`/dashboard/manage/${encoded}/gift`}> {t("پیشنهادهای هدیه", "Gift suggestions")} </Link>
                <Link href={`/dashboard/manage/${encoded}/votes`}> {t("رأی‌گیری", "Voting")} </Link>
              </>}
              <Link href={`/dashboard/manage/${encoded}/media`}> {t("رسانه‌ها", "Media")} </Link>
              {owner && <Link href={`/dashboard/manage/${encoded}/share`}> {t("پیوندهای اشتراک", "Share links")} </Link>}
              <Link href={`/dashboard/manage/${encoded}/activity`}> {t("فعالیت اخیر", "Recent activity")} </Link>
              <Link href={`/dashboard/manage/${encoded}/analytics`}> {t("آمار جشن", "Celebration analytics")} </Link>
              {owner && <Link href={`/dashboard/manage/${encoded}/settings`}> {t("تنظیمات مشارکت", "Participation settings")} </Link>}
              </nav>
            </details>
          </section>
          <PanelPreview host={host} recipient={recipient} loadMore={loadMore} />
          <section className="manage-section manage-screen" id="design" aria-labelledby="manage-design-title">
            <h2 id="manage-design-title"> {t("طرح و جلد", "Design and cover")} </h2>
            {!closed && <details><summary> {t("بارگذاری تصویر جلد", "Upload cover image")} </summary><MediaAttachment slug={slug} /></details>}
            <div className="manage-links">
              <Link href={`${designHref}#appearance-copy`}> {t("متن روی طرح", "Design text")} </Link>
              <Link href={`${designHref}#appearance-background`}> {t("پس‌زمینه", "Background")} </Link>
              <Link href={`${designHref}#appearance-icon`}> {t("نماد", "Icon")} </Link>
            </div>
          </section>
          <section className="manage-section manage-screen" id="recipient" aria-labelledby="manage-recipient-title">
            <h2 id="manage-recipient-title"> {t("گیرنده", "Recipient")} </h2>
            <p>{recipientName ? <bdi>{recipientName}</bdi> : t("نام گیرنده وارد نشده است.", "No recipient name has been entered.")}</p>
            <div className="manage-links">
              <Link href={`${designHref}#appearance-copy`}> {t("ویرایش نام روی طرح", "Edit the displayed recipient name")} </Link>
              {publicHref && <Link href={publicHref}> {t("باز کردن صفحهٔ منتشرشده", "Open published page")} </Link>}
            </div>
          </section>
          {(!closed || (owner && !record.archivedAt)) && <div className="manage-screen" id="controls">
            {query.result === 'lifecycle-error' && <p role="alert"> {t("تغییر وضعیت جشن انجام نشد.", "Could not change the celebration status.")} </p>}
            <ManagementControls slug={slug} mode={host.displayMode ?? 'CARD'} status={status} owner={owner} archived={!!record.archivedAt} />
          </div>}
          {owner && <div className="manage-team manage-screen" id="team"><TeamControls slug={slug} status={status} /></div>}
          {owner && <section className="manage-section manage-screen" id="plan" aria-labelledby="manage-plan-title">
            <h2 id="manage-plan-title"> {t("وضعیت پلن", "Plan status")} </h2>
            {checkoutData ? <p>{purchase ? `${purchase.plan.name} · ${formatCreationAmount(purchase.amount, purchase.currency, locale)}` : t("کلاسیک · رایگان", "Classic · Free")}</p>
              : <p role="status"> {t("وضعیت پلن در دسترس نیست.", "Plan status is unavailable.")} </p>}
            {purchase && <p>{purchase.status === 'ACTIVE' ? t("فعال", "Active") : purchase.status === 'PENDING' ? t("در انتظار پرداخت", "Awaiting payment") : t("غیرفعال", "Inactive")}</p>}
            {query.result === 'error' && <p role="alert"> {t("پرداخت تأیید نشد. وضعیت پلن را بررسی کنید.", "Could not confirm payment. Check your plan status.")} </p>}
            {purchase?.status === 'PENDING' && (purchase.testCheckout
              ? <form action={settle}><button type="submit"> {t("تکمیل پرداخت آزمایشی", "Complete test payment")} </button></form>
              : <p> {t("پرداخت آنلاین فعلاً در دسترس نیست.", "Online payment is temporarily unavailable.")} </p>)}
            {checkoutData && !purchase && !closed && <UpgradeOffer slug={slug} />}
          </section>}
        </div>
      </div>
    </main>
  );
}
