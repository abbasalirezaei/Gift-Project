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

export const metadata = { title: 'مدیریت جشن | هم‌هدیه', robots: { index: false } };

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
const visibilityText = { PUBLIC: 'عمومی', UNLISTED: 'فقط با پیوند', PRIVATE: 'خصوصی' };
const statusText: Record<string, string> = { DRAFT: 'پیش‌نویس', ACTIVE: 'منتشرشده', PAUSED: 'متوقف‌شده', CLOSED: 'بسته‌شده', ARCHIVED: 'بایگانی‌شده' };
const date = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
const quantity = new Intl.NumberFormat('fa-IR');

function LocalDate({ value }: { value?: string | null }) {
  return value ? <time dateTime={value}>{date.format(new Date(value))}</time> : 'تنظیم نشده';
}

export default async function ManageCard({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ result?: string; messagePage?: string }>;
}) {
  const { slug } = await params;
  const encoded = encodeURIComponent(slug);
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const detailEndpoint = `owner/celebrations/${encoded}`;
  const endpoint = `${detailEndpoint}/checkout`;
  const response = await giftApi(detailEndpoint, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main><p role="alert">دریافت اطلاعات جشن ممکن نشد.</p><Link href="/dashboard">داشبورد</Link></main>;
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
    <main className="manage-panel" dir="rtl">
      <header className="manage-header manage-screen">
        <Link className="text-link" href="/dashboard">همهٔ جشن‌های من</Link>
        <div><h1 dir="auto">{host.appearance?.title || host.title}</h1>
          <p>{statusText[displayStatus] ?? displayStatus} · {visibilityText[visibility]} · {owner ? 'میزبان' : 'هم‌مدیر'}</p>
        </div>
      </header>
      <div className="manage-layout">
        <aside className="manage-sidebar manage-screen">
          <nav aria-label="بخش‌های مدیریت جشن">
            <a href="#overview">نمای کلی</a>
            <a href="#preview">پیش‌نمایش</a>
            <a href="#design">طرح و جلد</a>
            <a href="#recipient">گیرنده</a>
            <a href="#messages">پیام‌ها و دریافت نسخه</a>
            {(!closed || (owner && !record.archivedAt)) && <a href="#controls">تنظیمات جشن</a>}
            {owner && <a href="#team">تیم مدیریت</a>}
            {owner && <a href="#plan">وضعیت پلن</a>}
          </nav>
        </aside>
        <div className="manage-content">
          <section className="manage-section manage-screen" id="overview" aria-labelledby="manage-overview-title">
            <h2 id="manage-overview-title">نمای کلی</h2>
            <dl className="manage-stats">
              <div><dt>پیام قابل مشاهده برای میزبان</dt><dd>{quantity.format(messageCount)}</dd></div>
              <div><dt>مشارکت تأییدشده</dt><dd>{quantity.format(contributionCount)}</dd></div>
              <div><dt>ایجاد جشن</dt><dd><LocalDate value={record.createdAt} /></dd></div>
              <div><dt>آخرین تغییر جشن</dt><dd><LocalDate value={record.updatedAt} /></dd></div>
              <div><dt>پایان خودکار</dt><dd><LocalDate value={record.expiresAt} /></dd></div>
              {record.archivedAt && <div><dt>زمان بایگانی</dt><dd><LocalDate value={record.archivedAt} /></dd></div>}
            </dl>
            <nav className="manage-links" aria-label="دسترسی سریع">
              {!closed && <Link href={designHref}>ویرایش طرح</Link>}
              {publicHref && <Link href={publicHref}>مشاهدهٔ صفحهٔ عمومی</Link>}
              <Link href={`/dashboard/manage/${encoded}/messages`}>مدیریت پیام‌ها</Link>
              <Link href={`/dashboard/manage/${encoded}/participants`}>اعضای جشن</Link>
              <Link href={`/dashboard/manage/${encoded}/contributions`}>مشارکت‌ها</Link>
              <Link href={`/dashboard/manage/${encoded}/finances`}>خلاصهٔ مالی</Link>
              {!closed && <>
                <Link href={`/dashboard/manage/${encoded}/gift`}>پیشنهادهای هدیه</Link>
                <Link href={`/dashboard/manage/${encoded}/votes`}>رأی‌گیری</Link>
              </>}
              <Link href={`/dashboard/manage/${encoded}/media`}>رسانه‌ها</Link>
              {owner && <Link href={`/dashboard/manage/${encoded}/share`}>پیوندهای اشتراک</Link>}
              <Link href={`/dashboard/manage/${encoded}/activity`}>فعالیت اخیر</Link>
              <Link href={`/dashboard/manage/${encoded}/analytics`}>آمار جشن</Link>
              {owner && <Link href={`/dashboard/manage/${encoded}/settings`}>تنظیمات مشارکت</Link>}
            </nav>
          </section>
          <PanelPreview host={host} recipient={recipient} messageCount={messageCount} contributionCount={contributionCount} loadMore={loadMore} />
          <section className="manage-section manage-screen" id="design" aria-labelledby="manage-design-title">
            <h2 id="manage-design-title">طرح و جلد</h2>
            {!closed && <details><summary>بارگذاری تصویر جلد</summary><MediaAttachment slug={slug} /></details>}
            <div className="manage-links">
              <Link href={`${designHref}#appearance-copy`}>متن روی طرح</Link>
              <Link href={`${designHref}#appearance-background`}>پس‌زمینه</Link>
              <Link href={`${designHref}#appearance-icon`}>نماد</Link>
            </div>
          </section>
          <section className="manage-section manage-screen" id="recipient" aria-labelledby="manage-recipient-title">
            <h2 id="manage-recipient-title">گیرنده</h2>
            <p>{recipientName ? <bdi>{recipientName}</bdi> : 'نام گیرنده وارد نشده است.'}</p>
            <div className="manage-links">
              <Link href={`${designHref}#appearance-copy`}>ویرایش نام روی طرح</Link>
              {publicHref && <Link href={publicHref}>باز کردن صفحهٔ منتشرشده</Link>}
            </div>
          </section>
          {(!closed || (owner && !record.archivedAt)) && <div className="manage-screen" id="controls">
            {query.result === 'lifecycle-error' && <p role="alert">تغییر وضعیت جشن انجام نشد.</p>}
            <ManagementControls slug={slug} mode={host.displayMode ?? 'CARD'} status={status} owner={owner} archived={!!record.archivedAt} />
          </div>}
          {owner && <div className="manage-screen" id="team"><TeamControls slug={slug} status={status} /></div>}
          {owner && <section className="manage-section manage-screen" id="plan" aria-labelledby="manage-plan-title">
            <h2 id="manage-plan-title">وضعیت پلن</h2>
            {checkoutData ? <p>{purchase ? `${purchase.plan.name} · ${formatCreationAmount(purchase.amount, purchase.currency)}` : 'کلاسیک · رایگان'}</p>
              : <p role="status">وضعیت پلن در دسترس نیست.</p>}
            {purchase && <p>{purchase.status === 'ACTIVE' ? 'فعال' : purchase.status === 'PENDING' ? 'در انتظار پرداخت' : 'غیرفعال'}</p>}
            {query.result === 'error' && <p role="alert">پرداخت تأیید نشد. وضعیت پلن را بررسی کنید.</p>}
            {purchase?.status === 'PENDING' && (purchase.testCheckout
              ? <form action={settle}><button type="submit">تکمیل پرداخت آزمایشی</button></form>
              : <p>پرداخت آنلاین فعلاً در دسترس نیست.</p>)}
            {checkoutData && !purchase && !closed && <UpgradeOffer slug={slug} />}
          </section>}
        </div>
      </div>
    </main>
  );
}
