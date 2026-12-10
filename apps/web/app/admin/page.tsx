import { browserLanguage, interfaceLanguage } from '../interface-language';
import { translator } from '../account/language';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { changeTemplateStatus, changeUserStatus, rename, review, saveTemplate } from './actions';
import { localizedOccasion, occasionCatalog } from '../occasion-catalog';
import { cardThemes } from '../celebrations/card';
import { Celebrations, Plans, Transactions, type CelebrationRow, type PlanRow, type TransactionRow } from './operations';
import { AdminShell, adminSections } from './admin-shell';
import { AdminCatalog } from './catalog';
import { AdminAudit, AdminSystemSettings } from './system';
import './style.css';

export async function generateMetadata() {
  const headers = await sessionHeaders();
  const t = translator(headers ? await interfaceLanguage(headers) : await browserLanguage());
  return { title: t("مدیریت سایت | هم‌هدیه", "Site administration | Hamhediyeh"), robots: { index: false, follow: false } };
}

function reportStates(t: ReturnType<typeof translator>): Record<string, string> {
  return {
  PENDING: t("جدید", "New"), UNDER_REVIEW: t("در حال بررسی", "Under review"), RESOLVED: t("رسیدگی شد", "Resolved"), DISMISSED: t("رد شد", "Dismissed"),
};
}
function reportTypes(t: ReturnType<typeof translator>): Record<string, string> {
  return {
  SPAM: t("هرزنامه", "Spam"), ABUSE: t("سوءاستفاده", "Abuse"), FRAUD: t("تقلب", "Fraud"), INAPPROPRIATE_CONTENT: t("محتوای نامناسب", "Inappropriate content"),
  PRIVACY_VIOLATION: t("نقض حریم خصوصی", "Privacy violation"), MISLEADING_INFORMATION: t("اطلاعات گمراه‌کننده", "Misleading information"), OTHER: t("سایر", "Other"),
};
}
type UserRow = { id: string; email: string | null; displayName: string; createdAt: string; deletedAt: string | null; blockedAt: string | null };
type ReportRow = { id: string; type: string; status: string; details: string | null; createdAt: string; message: { body: string };
  resolutionNote: string | null; reviewedAt: string | null; reviewer: { displayName: string } | null };
type PageData<T> = { items: T[]; hasMore: boolean };
type Template = {
  id: string; slug: string; name: string; description: string | null; kind: string; access: string;
  status: string; updatedAt: string; sortOrder: number; occasionCategory: { slug: string } | null;
  design: { cardTheme?: string } | null;
};
function templateStates(t: ReturnType<typeof translator>): Record<string, string> {
  return { DRAFT: t("پیش‌نویس", "Draft"), PUBLISHED: t("منتشرشده", "Published"), ARCHIVED: t("بایگانی‌شده", "Archived") };
}

function TemplateForm({ row, page, locale }: { row?: Template; page: number; locale: string }) {
  const t = translator(locale);
  return <form action={saveTemplate.bind(null, row?.id ?? null, page)}>
    <input type="hidden" name="version" value={row?.updatedAt ?? ''} />
    <label> {t("نام", "Name")} <input name="name" defaultValue={row?.name} required maxLength={120} /></label>
    <label> {t("شناسهٔ انگلیسی", "Slug")} <input name="slug" dir="ltr" defaultValue={row?.slug} required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
    <label> {t("توضیح", "Description")} <input name="description" defaultValue={row?.description ?? ''} maxLength={500} /></label>
    <label> {t("مناسبت", "Occasion")} <select name="category" required defaultValue={row?.occasionCategory?.slug ?? ''}>
      <option value="" disabled> {t("انتخاب مناسبت", "Choose an occasion")} </option>
      {occasionCatalog.map(entry => localizedOccasion(entry, locale)).map(({ slug, title }) => <option key={slug} value={slug}>{title}</option>)}
    </select></label>
    <label> {t("نوع", "Type")} <select name="kind" defaultValue={row?.kind ?? 'CARD'}><option value="CARD"> {t("کارت", "Card")} </option><option value="BOARD"> {t("برد", "Board")} </option></select></label>
    <label> {t("دسترسی", "Access")} <select name="access" defaultValue={row?.access ?? 'FREE'}><option value="FREE"> {t("رایگان", "Free")} </option><option value="PREMIUM"> {t("پریمیوم", "Premium")} </option></select></label>
    <label> {t("طرح", "Design")} <select name="cardTheme" defaultValue={row?.design?.cardTheme ?? 'TAZHIB'}>
      {cardThemes.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
    </select></label>
    <label> {t("ترتیب نمایش", "Display order")} <input name="sortOrder" type="number" min={0} max={10000} required defaultValue={row?.sortOrder ?? 0} /></label>
    <button className="primary">{row ? t("ذخیرهٔ تغییرات", "Save changes") : t("ایجاد پیش‌نویس", "Create draft")}</button>
  </form>;
}

function Templates({ rows, page, locale }: { rows: Template[]; page: number; locale: string }) {
  const states = templateStates(translator(locale));
  const t = translator(locale);
  return <ul className="admin-list">{rows.map((row) => <li key={row.id}>
    <h3>{row.name}</h3>
    <p>{states[row.status]} · <bdi>{row.slug}</bdi></p>
    <details><summary> {t("ویرایش قالب", "Edit template")} </summary><TemplateForm row={row} page={page} locale={locale} /></details>
    <form action={changeTemplateStatus.bind(null, row.id, page)}>
      <input type="hidden" name="version" value={row.updatedAt} />
      <label> {t("وضعیت", "Status")} <select name="status" defaultValue="" required>
        <option value="" disabled> {t("انتخاب وضعیت", "Choose a status")} </option>
        {Object.entries(states).filter(([status]) => status !== row.status).map(([status, title]) =>
          <option key={status} value={status}>{title}</option>)}
      </select></label>
      <button className="primary"> {t("تغییر وضعیت", "Change status")} </button>
    </form>
  </li>)}</ul>;
}

function Users({ rows, page, locale }: { rows: UserRow[]; page: number; locale: string }) {
  const t = translator(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  return <ul className="admin-list">{rows.map((row) => <li key={row.id}>
    <h3>{row.displayName}</h3>
    <p><bdi>{row.email}</bdi> · {t("عضویت", "Joined")} {date.format(new Date(row.createdAt))}</p>
    {row.deletedAt ? <p> {t("حساب حذف‌شده", "Deleted account")} </p> : <><p>{row.blockedAt ? t('مسدود', 'Blocked') : t('فعال', 'Active')}</p>
    <details>
      <summary> {t("ویرایش نام نمایشی", "Edit display name")} </summary>
      <form action={rename.bind(null, row.id, page)}>
        <input type="hidden" name="previous" value={row.displayName} />
        <label> {t("نام نمایشی", "Display name")} <input name="displayName" defaultValue={row.displayName} maxLength={100} required /></label>
        <button className="primary"> {t("ذخیرهٔ نام", "Save name")} </button>
      </form>
    </details>
    <details>
      <summary>{row.blockedAt ? t('فعال‌سازی حساب', 'Reactivate account') : t('مسدودسازی حساب', 'Block account')}</summary>
      <form action={changeUserStatus.bind(null, row.id, page, row.blockedAt ?? null)}>
        {!row.blockedAt && <p>{t('ورودهای فعال این کاربر بسته می‌شوند.', 'This user will be signed out of all active sessions.')}</p>}
        <label><input type="checkbox" name="confirmed" required /> {t('تغییر وضعیت حساب را تأیید می‌کنم', 'I confirm the account status change')}</label>
        <button className="primary">{t('ثبت وضعیت حساب', 'Save account status')}</button>
      </form>
    </details></>}
  </li>)}</ul>;
}

function Reports({ rows, page, locale, filters }: { rows: ReportRow[]; page: number; locale: string; filters: string }) {
  const t = translator(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  const states = reportStates(t);
  const types = reportTypes(t);
  return <ul className="admin-list">{rows.map((row) => <li key={row.id}>
    <h3>{types[row.type] ?? row.type}</h3>
    <p>{states[row.status]} · {date.format(new Date(row.createdAt))}</p>
    <details>
      <summary> {t("جزئیات و رسیدگی", "Details and review")} </summary>
      <blockquote>{row.message.body}</blockquote>
      {row.details && <p> {t("شرح گزارش:", "Report details:")} {row.details}</p>}
      {row.reviewedAt && <p>{t('آخرین بررسی', 'Last reviewed')} · {date.format(new Date(row.reviewedAt))} {row.reviewer && <bdi>{row.reviewer.displayName}</bdi>}</p>}
      <form action={review.bind(null, row.id, page, filters)}>
        <input type="hidden" name="previous" value={row.status} />
        <label> {t("وضعیت جدید", "New status")} <select name="status" defaultValue="" required>
          <option value="" disabled> {t("انتخاب وضعیت", "Choose a status")} </option>
          {Object.entries(states).filter(([key]) => key !== row.status).map(([key, label]) =>
            <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>{t('یادداشت رسیدگی', 'Review note')} <textarea name="resolutionNote" defaultValue={row.resolutionNote ?? ''} maxLength={2000} dir="auto" /></label>
        <button className="primary"> {t("ثبت وضعیت", "Save status")} </button>
      </form>
    </details>
  </li>)}</ul>;
}

export default async function Admin({ searchParams }: {
  searchParams: Promise<{ tab?: string; page?: string; result?: string; status?: string; type?: string; action?: string; range?: string; owner?: string }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const sections = adminSections(locale);
  const tab = query.tab && Object.hasOwn(sections, query.tab) ? query.tab as keyof typeof sections : 'dashboard';

  if (tab === 'dashboard') return <AdminDashboardPage range={query.range} />;
  if (tab === 'catalog') return <AdminCatalog locale={locale} headers={headers} result={query.result} />;
  if (tab === 'media') return <AdminMediaPage page={query.page} status={query.status} owner={query.owner} result={query.result} />;
  if (tab === 'gifts') return <AdminGiftsPage page={query.page} result={query.result} />;
  if (tab === 'wallets') return <AdminWalletsPage page={query.page} result={query.result} />;
  if (tab === 'notifications') return <AdminNotificationsPage page={query.page} result={query.result} />;
  if (tab === 'invitations') return <AdminInvitationsPage page={query.page} result={query.result} />;
  if (tab === 'audit-logs') return <AdminAudit locale={locale} headers={headers} page={/^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1} action={query.action} />;
  if (tab === 'system-settings') return <AdminSystemSettings locale={locale} headers={headers} result={query.result} />;

  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;
  const states = reportStates(t);
  const types = reportTypes(t);
  const filters = new URLSearchParams();
  if (tab === 'reports' && query.status && Object.hasOwn(states, query.status)) filters.set('status', query.status);
  if (tab === 'reports' && query.type && Object.hasOwn(types, query.type)) filters.set('type', query.type);
  const pagination = (index: number) => new URLSearchParams({ ...Object.fromEntries(filters), page: String(index) });
  const response = await giftApi(`admin/${tab}?${pagination(page)}`, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  const data: PageData<UserRow | ReportRow | Template | CelebrationRow | TransactionRow | PlanRow> | null = response?.ok ? await response.json() : null;

  return <AdminShell locale={locale} current={tab} title={t("مدیریت سایت", "Site administration")}>
    {query.result === 'saved' && <p role="status" className="alert">{t("تغییر ذخیره شد.", "Change saved.")} </p>}
    {query.result === 'conflict' && <p role="alert" className="alert">{t("این مورد تغییر کرده است. اطلاعات فعلی را دوباره بررسی کنید.", "This item has changed. Check the current details.")} </p>}
    {query.result === 'error' && <p role="alert" className="alert">{t("ذخیرهٔ تغییر تأیید نشد. اطلاعات فعلی را بررسی کنید.", "Could not confirm the change was saved. Check the current details.")} </p>}
    <section className="admin-section" aria-labelledby="admin-section-title">
      <h2 id="admin-section-title">{sections[tab]}</h2>
      {tab === 'reports' && <form className="admin-filters" action="/admin">
        <input type="hidden" name="tab" value="reports" />
        <label>{t('وضعیت', 'Status')} <select name="status" defaultValue={filters.get('status') ?? ''}>
          <option value="">{t('همه', 'All')}</option>
          {Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>{t('نوع گزارش', 'Report type')} <select name="type" defaultValue={filters.get('type') ?? ''}>
          <option value="">{t('همه', 'All')}</option>
          {Object.entries(types).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <button className="primary">{t('اعمال فیلتر', 'Apply filters')}</button>
      </form>}
      {tab === 'templates' && data && <details><summary> {t("قالب جدید", "New template")} </summary><TemplateForm page={page} locale={locale} /></details>}
      {!data ? <p role="alert" className="alert"> {t("دریافت اطلاعات موقتاً ممکن نیست.", "Could not load data at this time.")} </p> :
        !data.items.length ? <p>{t("موردی در این صفحه نیست.", "There are no items on this page.")}</p> :
        tab === 'users' ? <Users rows={data.items as UserRow[]} page={page} locale={locale} /> :
          tab === 'templates' ? <Templates rows={data.items as Template[]} page={page} locale={locale} /> :
          tab === 'celebrations' ? <Celebrations rows={data.items as CelebrationRow[]} page={page} locale={locale} /> :
          tab === 'transactions' ? <Transactions rows={data.items as TransactionRow[]} locale={locale} /> :
          tab === 'plans' ? <Plans rows={data.items as PlanRow[]} page={page} locale={locale} /> :
          <Reports rows={data.items as ReportRow[]} page={page} locale={locale} filters={filters.toString()} />}
    </section>
    {(page > 1 || data?.hasMore) && <nav className="admin-pagination" aria-label={t("صفحه‌بندی", "Pagination")}>
      {page > 1 && <Link href={`/admin?tab=${tab}&${pagination(page - 1)}`}> {t("صفحهٔ قبل", "Previous page")} </Link>}
      {data?.hasMore && <Link href={`/admin?tab=${tab}&${pagination(page + 1)}`}> {t("صفحهٔ بعد", "Next page")} </Link>}
    </nav>}
  </AdminShell>;
}

async function AdminDashboardPage({ range }: { range?: string }) {
  const mod = await import('./dashboard/page');
  return <mod.default searchParams={Promise.resolve({ range })} />;
}

async function AdminMediaPage({ page, status, owner, result }: { page?: string; status?: string; owner?: string; result?: string }) {
  const mod = await import('./media/page');
  return <mod.default searchParams={Promise.resolve({ page, status, owner, result })} />;
}

async function AdminGiftsPage({ page, result }: { page?: string; result?: string }) {
  const mod = await import('./gifts/page');
  return <mod.default searchParams={Promise.resolve({ page, result })} />;
}

async function AdminWalletsPage({ page, result }: { page?: string; result?: string }) {
  const mod = await import('./wallets/page');
  return <mod.default searchParams={Promise.resolve({ page, result })} />;
}

async function AdminNotificationsPage({ page, result }: { page?: string; result?: string }) {
  const mod = await import('./notifications/page');
  return <mod.default searchParams={Promise.resolve({ page, result })} />;
}

async function AdminInvitationsPage({ page, result }: { page?: string; result?: string }) {
  const mod = await import('./invitations/page');
  return <mod.default searchParams={Promise.resolve({ page, result })} />;
}
