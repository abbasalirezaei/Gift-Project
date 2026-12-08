import { browserLanguage, interfaceLanguage } from '../interface-language';
import { translator } from '../account/language';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { changeTemplateStatus, rename, review, saveTemplate } from './actions';
import { localizedOccasion, occasionCatalog } from '../occasion-catalog';
import { cardThemes } from '../celebrations/card';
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
type UserRow = { id: string; email: string | null; displayName: string; createdAt: string; deletedAt: string | null };
type ReportRow = { id: string; type: string; status: string; details: string | null; createdAt: string; message: { body: string } };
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
    <button>{row ? t("ذخیرهٔ تغییرات", "Save changes") : t("ایجاد پیش‌نویس", "Create draft")}</button>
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
      <button> {t("تغییر وضعیت", "Change status")} </button>
    </form>
  </li>)}</ul>;
}

function Users({ rows, page, locale }: { rows: UserRow[]; page: number; locale: string }) {
  const t = translator(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  return <ul className="admin-list">{rows.map((row) => <li key={row.id}>
    <h3>{row.displayName}</h3>
    <p><bdi>{row.email}</bdi> · {t("عضویت", "Joined")} {date.format(new Date(row.createdAt))}</p>
    {row.deletedAt ? <p> {t("حساب حذف‌شده", "Deleted account")} </p> : <details>
      <summary> {t("ویرایش نام نمایشی", "Edit display name")} </summary>
      <form action={rename.bind(null, row.id, page)}>
        <input type="hidden" name="previous" value={row.displayName} />
        <label> {t("نام نمایشی", "Display name")} <input name="displayName" defaultValue={row.displayName} maxLength={100} required /></label>
        <button> {t("ذخیرهٔ نام", "Save name")} </button>
      </form>
    </details>}
  </li>)}</ul>;
}

function Reports({ rows, page, locale }: { rows: ReportRow[]; page: number; locale: string }) {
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
      <form action={review.bind(null, row.id, page)}>
        <input type="hidden" name="previous" value={row.status} />
        <label> {t("وضعیت جدید", "New status")} <select name="status" defaultValue="" required>
          <option value="" disabled> {t("انتخاب وضعیت", "Choose a status")} </option>
          {Object.entries(states).filter(([key]) => key !== row.status).map(([key, label]) =>
            <option key={key} value={key}>{label}</option>)}
        </select></label>
        <button> {t("ثبت وضعیت", "Save status")} </button>
      </form>
    </details>
  </li>)}</ul>;
}

export default async function Admin({ searchParams }: {
  searchParams: Promise<{ tab?: string; page?: string; result?: string }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const tab = query.tab === 'reports' || query.tab === 'templates' ? query.tab : 'users';
  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;
  const response = await giftApi(`admin/${tab}?page=${page}`, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  const data: PageData<UserRow | ReportRow | Template> | null = response?.ok ? await response.json() : null;

  return <main className="admin-page" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <Link href="/dashboard"> {t("بازگشت به داشبورد من", "Back to my dashboard")} </Link>
    <h1> {t("مدیریت سایت", "Site administration")} </h1>
    <nav aria-label={t("بخش‌های مدیریت", "Administration sections")}>
      <Link aria-current={tab === 'users' ? 'page' : undefined} href="/admin"> {t("کاربران", "Users")} </Link>
      <Link aria-current={tab === 'reports' ? 'page' : undefined} href="/admin?tab=reports"> {t("گزارش‌های محتوا", "Content reports")} </Link>
      <Link aria-current={tab === 'templates' ? 'page' : undefined} href="/admin?tab=templates"> {t("قالب‌ها", "Templates")} </Link>
      <Link href="/admin/refunds"> {t("بازپرداخت‌ها", "Refunds")} </Link>
    </nav>
    {query.result === 'saved' && <p role="status"> {t("تغییر ذخیره شد.", "Change saved.")} </p>}
    {query.result === 'conflict' && <p role="alert"> {t("این مورد تغییر کرده است. اطلاعات فعلی را دوباره بررسی کنید.", "This item has changed. Check the current details.")} </p>}
    {query.result === 'error' && <p role="alert"> {t("ذخیرهٔ تغییر تأیید نشد. اطلاعات فعلی را بررسی کنید.", "Could not confirm the change was saved. Check the current details.")} </p>}
    <section>
      <h2>{tab === 'users' ? t("کاربران", "Users") : tab === 'reports' ? t("گزارش‌های محتوا", "Content reports") : t("قالب‌ها", "Templates")}</h2>
      {tab === 'templates' && data && <details><summary> {t("قالب جدید", "New template")} </summary><TemplateForm page={page} locale={locale} /></details>}
      {!data ? <p role="alert"> {t("دریافت اطلاعات موقتاً ممکن نیست.", "Could not load data at this time.")} </p> :
        !data.items.length ? <p>{page > 1 ? t("موردی در این صفحه نیست.", "There are no items on this page.") :
          tab === 'users' ? t("هنوز کاربری ثبت نشده است.", "There are no registered users yet.") : tab === 'reports' ? t("هنوز گزارشی ثبت نشده است.", "There are no reports yet.") : t("هنوز قالبی ثبت نشده است.", "There are no templates yet.")}</p> :
        tab === 'users' ? <Users rows={data.items as UserRow[]} page={page} locale={locale} /> :
          tab === 'templates' ? <Templates rows={data.items as Template[]} page={page} locale={locale} /> :
          <Reports rows={data.items as ReportRow[]} page={page} locale={locale} />}
    </section>
    {(page > 1 || data?.hasMore) && <nav aria-label={t("صفحه‌بندی", "Pagination")}>
      {page > 1 && <Link href={`/admin?tab=${tab}&page=${page - 1}`}> {t("صفحهٔ قبل", "Previous page")} </Link>}
      {data?.hasMore && <Link href={`/admin?tab=${tab}&page=${page + 1}`}> {t("صفحهٔ بعد", "Next page")} </Link>}
    </nav>}
  </main>;
}
