import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { changeTemplateStatus, rename, review, saveTemplate } from './actions';
import { occasionCatalog } from '../occasion-catalog';
import { cardThemes } from '../celebrations/card';
import './style.css';

export const metadata = { title: 'مدیریت سایت | هم‌هدیه', robots: { index: false, follow: false } };

const reportStates: Record<string, string> = {
  PENDING: 'جدید', UNDER_REVIEW: 'در حال بررسی', RESOLVED: 'رسیدگی شد', DISMISSED: 'رد شد',
};
const reportTypes: Record<string, string> = {
  SPAM: 'هرزنامه', ABUSE: 'سوءاستفاده', FRAUD: 'تقلب', INAPPROPRIATE_CONTENT: 'محتوای نامناسب',
  PRIVACY_VIOLATION: 'نقض حریم خصوصی', MISLEADING_INFORMATION: 'اطلاعات گمراه‌کننده', OTHER: 'سایر',
};
const date = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
type UserRow = { id: string; email: string | null; displayName: string; createdAt: string; deletedAt: string | null };
type ReportRow = { id: string; type: string; status: string; details: string | null; createdAt: string; message: { body: string } };
type PageData<T> = { items: T[]; hasMore: boolean };
type Template = {
  id: string; slug: string; name: string; description: string | null; kind: string; access: string;
  status: string; updatedAt: string; sortOrder: number; occasionCategory: { slug: string } | null;
  design: { cardTheme?: string } | null;
};
const templateStates = { DRAFT: 'پیش‌نویس', PUBLISHED: 'منتشرشده', ARCHIVED: 'بایگانی‌شده' };

function TemplateForm({ row, page }: { row?: Template; page: number }) {
  return <form action={saveTemplate.bind(null, row?.id ?? null, page)}>
    <input type="hidden" name="version" value={row?.updatedAt ?? ''} />
    <label>نام<input name="name" defaultValue={row?.name} required maxLength={120} /></label>
    <label>شناسهٔ انگلیسی<input name="slug" dir="ltr" defaultValue={row?.slug} required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
    <label>توضیح<input name="description" defaultValue={row?.description ?? ''} maxLength={500} /></label>
    <label>مناسبت<select name="category" required defaultValue={row?.occasionCategory?.slug ?? ''}>
      <option value="" disabled>انتخاب مناسبت</option>
      {occasionCatalog.map(({ slug, title }) => <option key={slug} value={slug}>{title}</option>)}
    </select></label>
    <label>نوع<select name="kind" defaultValue={row?.kind ?? 'CARD'}><option value="CARD">کارت</option><option value="BOARD">برد</option></select></label>
    <label>دسترسی<select name="access" defaultValue={row?.access ?? 'FREE'}><option value="FREE">رایگان</option><option value="PREMIUM">پریمیوم</option></select></label>
    <label>طرح<select name="cardTheme" defaultValue={row?.design?.cardTheme ?? 'TAZHIB'}>
      {cardThemes.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
    </select></label>
    <label>ترتیب نمایش<input name="sortOrder" type="number" min={0} max={10000} required defaultValue={row?.sortOrder ?? 0} /></label>
    <button>{row ? 'ذخیرهٔ تغییرات' : 'ایجاد پیش‌نویس'}</button>
  </form>;
}

function Templates({ rows, page }: { rows: Template[]; page: number }) {
  return <ul className="admin-list">{rows.map((row) => <li key={row.id}>
    <h3>{row.name}</h3>
    <p>{templateStates[row.status as keyof typeof templateStates]} · <bdi>{row.slug}</bdi></p>
    <details><summary>ویرایش قالب</summary><TemplateForm row={row} page={page} /></details>
    <form action={changeTemplateStatus.bind(null, row.id, page)}>
      <input type="hidden" name="version" value={row.updatedAt} />
      <label>وضعیت<select name="status" defaultValue="" required>
        <option value="" disabled>انتخاب وضعیت</option>
        {Object.entries(templateStates).filter(([status]) => status !== row.status).map(([status, title]) =>
          <option key={status} value={status}>{title}</option>)}
      </select></label>
      <button>تغییر وضعیت</button>
    </form>
  </li>)}</ul>;
}

function Users({ rows, page }: { rows: UserRow[]; page: number }) {
  return <ul className="admin-list">{rows.map((row) => <li key={row.id}>
    <h3>{row.displayName}</h3>
    <p><bdi>{row.email}</bdi> · عضویت {date.format(new Date(row.createdAt))}</p>
    {row.deletedAt ? <p>حساب حذف‌شده</p> : <details>
      <summary>ویرایش نام نمایشی</summary>
      <form action={rename.bind(null, row.id, page)}>
        <input type="hidden" name="previous" value={row.displayName} />
        <label>نام نمایشی<input name="displayName" defaultValue={row.displayName} maxLength={100} required /></label>
        <button>ذخیرهٔ نام</button>
      </form>
    </details>}
  </li>)}</ul>;
}

function Reports({ rows, page }: { rows: ReportRow[]; page: number }) {
  return <ul className="admin-list">{rows.map((row) => <li key={row.id}>
    <h3>{reportTypes[row.type] ?? row.type}</h3>
    <p>{reportStates[row.status]} · {date.format(new Date(row.createdAt))}</p>
    <details>
      <summary>جزئیات و رسیدگی</summary>
      <blockquote>{row.message.body}</blockquote>
      {row.details && <p>شرح گزارش: {row.details}</p>}
      <form action={review.bind(null, row.id, page)}>
        <input type="hidden" name="previous" value={row.status} />
        <label>وضعیت جدید<select name="status" defaultValue="" required>
          <option value="" disabled>انتخاب وضعیت</option>
          {Object.entries(reportStates).filter(([key]) => key !== row.status).map(([key, label]) =>
            <option key={key} value={key}>{label}</option>)}
        </select></label>
        <button>ثبت وضعیت</button>
      </form>
    </details>
  </li>)}</ul>;
}

export default async function Admin({ searchParams }: {
  searchParams: Promise<{ tab?: string; page?: string; result?: string }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const query = await searchParams;
  const tab = query.tab === 'reports' || query.tab === 'templates' ? query.tab : 'users';
  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;
  const response = await giftApi(`admin/${tab}?page=${page}`, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  const data: PageData<UserRow | ReportRow | Template> | null = response?.ok ? await response.json() : null;

  return <main className="admin-page">
    <Link href="/dashboard">بازگشت به داشبورد من</Link>
    <h1>مدیریت سایت</h1>
    <nav aria-label="بخش‌های مدیریت">
      <Link aria-current={tab === 'users' ? 'page' : undefined} href="/admin">کاربران</Link>
      <Link aria-current={tab === 'reports' ? 'page' : undefined} href="/admin?tab=reports">گزارش‌های محتوا</Link>
      <Link aria-current={tab === 'templates' ? 'page' : undefined} href="/admin?tab=templates">قالب‌ها</Link>
      <Link href="/admin/refunds">بازپرداخت‌ها</Link>
    </nav>
    {query.result === 'saved' && <p role="status">تغییر ذخیره شد.</p>}
    {query.result === 'conflict' && <p role="alert">این مورد تغییر کرده است. اطلاعات فعلی را دوباره بررسی کنید.</p>}
    {query.result === 'error' && <p role="alert">ذخیرهٔ تغییر تأیید نشد. اطلاعات فعلی را بررسی کنید.</p>}
    <section>
      <h2>{tab === 'users' ? 'کاربران' : tab === 'reports' ? 'گزارش‌های محتوا' : 'قالب‌ها'}</h2>
      {tab === 'templates' && data && <details><summary>قالب جدید</summary><TemplateForm page={page} /></details>}
      {!data ? <p role="alert">دریافت اطلاعات موقتاً ممکن نیست.</p> :
        !data.items.length ? <p>{page > 1 ? 'موردی در این صفحه نیست.' :
          tab === 'users' ? 'هنوز کاربری ثبت نشده است.' : tab === 'reports' ? 'هنوز گزارشی ثبت نشده است.' : 'هنوز قالبی ثبت نشده است.'}</p> :
        tab === 'users' ? <Users rows={data.items as UserRow[]} page={page} /> :
          tab === 'templates' ? <Templates rows={data.items as Template[]} page={page} /> :
          <Reports rows={data.items as ReportRow[]} page={page} />}
    </section>
    {(page > 1 || data?.hasMore) && <nav aria-label="صفحه‌بندی">
      {page > 1 && <Link href={`/admin?tab=${tab}&page=${page - 1}`}>صفحهٔ قبل</Link>}
      {data?.hasMore && <Link href={`/admin?tab=${tab}&page=${page + 1}`}>صفحهٔ بعد</Link>}
    </nav>}
  </main>;
}
