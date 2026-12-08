import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Brand, occasionLabels } from '../components';
import { giftApi, type Celebration } from '../data';
import { changeDisplayMode, editDraft, logout } from './actions';
import { CardPicker } from './card-picker';
import { InviteLink } from './invite-link';
import { SaveButton } from './save-button';
import { selectedCardTheme } from '../template-selection';
import { formatGiftAmount } from '../create/quote';
import './dashboard.css';

type OwnedCelebration = Celebration & { status: string; visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
  managementRole?: 'OWNER' | 'CO_ADMIN';
  contributionCount: number; collected: string | null; currency: string; scheduledDelivery: { status: string } | null;
  contributions?: { id: string; anonymous: boolean; guestName: string | null; message: { body: string } }[] };
const statuses: Record<string, string> = { DRAFT: 'پیش‌نویس', ACTIVE: 'فعال', PAUSED: 'متوقف', CLOSED: 'بسته', SENT: 'ارسال‌شده', SCHEDULED: 'زمان‌بندی‌شده' };
type Upcoming = { id: string; recipientName: string; occasion: keyof typeof occasionLabels; remindAt: string };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ result?: string; theme?: string; q?: string; status?: string; page?: string }> }) {
  const { result, theme, q, status, page } = await searchParams;
  const search = typeof q === 'string' ? q.trim().slice(0, 120) : '';
  const filter = typeof status === 'string' && Object.hasOwn(statuses, status) ? status : '';
  const index = typeof page === 'string' && /^[1-9]\d{0,4}$/.test(page) ? Number(page) : 1;
  const query = (n: number) => new URLSearchParams({ q: search, status: filter, page: String(n) }).toString();
  const selectedTheme = selectedCardTheme(theme);
  if (selectedTheme) redirect(`/create?theme=${selectedTheme}`);
  const token = (await cookies()).get('gift_session')?.value;
  if (!token) redirect('/login');
  const headers = { cookie: `gift_session=${encodeURIComponent(token)}` };
  const [response, adminAccess, reminders] = await Promise.all([
    giftApi('owner/celebrations?' + query(index), { headers }).catch(() => null),
    giftApi('admin/access', { headers }).catch(() => null),
    giftApi('owner/celebrations/dashboard/upcoming', { headers }).catch(() => null),
  ]);
  if (response?.status === 401) redirect('/login');
  const payload = response?.ok ? await response.json().catch(() => null) : null;
  const celebrations = Array.isArray(payload?.items) ? payload.items as OwnedCelebration[] : null;
  const upcoming: Upcoming[] | null = reminders?.ok ? await reminders.json().catch(() => null) : null;

  return (
    <div className="dashboard container">
      <header className="dashboard-header">
        <Link href="/"><Brand /></Link>
        <Link className="text-link" href="/">صفحهٔ اصلی</Link>
        {adminAccess?.ok && <Link className="text-link" href="/admin">مدیریت سایت</Link>}
        <Link className="text-link" href="/settings">تنظیمات حساب</Link>
        <Link className="text-link" href="/dashboard/notifications">اعلان‌ها</Link>
        <Link className="text-link" href="/dashboard/calendar">تقویم مناسبت‌ها</Link>
        <form action={logout}><button className="button button-small" type="submit">خروج</button></form>
      </header>
      <main>
        <h1>جشن‌های من</h1>
        {result === 'edit' && <p className="form-message" role="status">تغییرات پیش‌نویس ذخیره شد.</p>}
        {result === 'display-mode' && <p className="form-message" role="status">حالت نمایش ذخیره شد.</p>}
        {result === 'publish' && <p className="form-message" role="status">جشن با سطح دسترسی انتخاب‌شده فعال شد.</p>}
        {result === 'update-error' && <p className="form-error" role="alert">انجام تغییر تأیید نشد. وضعیت جشن را بررسی کنید.</p>}
        {result === 'logout-error' && <p className="form-error" role="alert">خروج انجام نشد. دوباره تلاش کنید.</p>}
        {result === 'created' && <p className="form-message" role="status">پیش‌نویس جشن ذخیره شد.</p>}
        {result === 'invalid' && <p className="form-error" role="alert">عنوان و مناسبت را بررسی کنید و دوباره تلاش کنید.</p>}
        {result === 'unavailable' && <p className="form-error" role="alert">نتوانستیم ثبت جشن را تأیید کنیم. پیش از تلاش دوباره، فهرست جشن‌ها را بررسی کنید.</p>}
        <div className="dashboard-grid">
          <section aria-labelledby="my-celebrations">
            <h2 id="my-celebrations">فهرست جشن‌ها</h2>
            <form className="dashboard-form" action="/dashboard">
              <label>عنوان جشن یا نام گیرنده<input name="q" defaultValue={search} maxLength={120} /></label>
              <label>وضعیت<select name="status" defaultValue={filter}><option value="">همه</option>
                {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
              <button type="submit">جست‌وجو</button>
            </form>
            {celebrations === null ? <p role="status">فعلاً فهرست جشن‌ها در دسترس نیست. صفحه را دوباره بارگذاری کنید.</p> :
              celebrations.length === 0 ? <p>{search || filter || index > 1 ? 'جشنی با این مشخصات پیدا نشد.' : 'هنوز جشنی نساخته‌اید.'}</p> :
              <ul className="dashboard-list">{celebrations.map((item) => (
                <li key={item.slug}>
                  <span className="eyebrow">{statuses[item.status]} · {occasionLabels[item.occasion ?? 'OTHER']}{item.managementRole === 'CO_ADMIN' && ' · هم‌مدیر'}</span>
                  <h3>{item.title}</h3>
                  <p>{item.contributionCount.toLocaleString('fa-IR')} مشارکت تأییدشده
                    {item.collected !== null && <> · <bdi>{formatGiftAmount(item.collected, item.currency)}</bdi></>}
                    {item.scheduledDelivery && statuses[item.scheduledDelivery.status] && ' · ' + statuses[item.scheduledDelivery.status]}</p>
                  <Link className="text-link" href={`/dashboard/manage/${encodeURIComponent(item.slug)}`}>مدیریت جشن</Link>
                  {item.beneficiary && <p>برای {item.beneficiary.displayName}</p>}
                  {item.description && <p>{item.description}</p>}
                  {(item.status === 'DRAFT' || item.status === 'ACTIVE') && (
                    <form className="dashboard-form" action={changeDisplayMode.bind(null, item.slug)}>
                      <label>حالت نمایش<select name="displayMode" defaultValue={item.displayMode ?? 'CARD'}>
                        <option value="CARD">کارت</option>
                        <option value="BOARD">برد</option>
                      </select></label>
                      <button type="submit" className="button button-small">ذخیرهٔ حالت نمایش</button>
                    </form>
                  )}
                  {!!item.contributions?.length && <details>
                    <summary>آخرین پیام‌های تبریک</summary>
                    {item.contributions.map(note => <blockquote key={note.id}>
                      <strong>{note.anonymous ? 'ناشناس' : note.guestName || 'مهمان'}</strong>
                      <p>{note.message.body}</p>
                    </blockquote>)}
                  </details>}
                  {item.status !== 'CLOSED' && <Link className="text-link" href={`/dashboard/design/${encodeURIComponent(item.slug)}`}>ویرایش طرح</Link>}
                  {(item.status === 'DRAFT' || item.visibility === 'PRIVATE') &&
                    <Link className="text-link" href={`/dashboard/preview/${encodeURIComponent(item.slug)}`}>
                      {item.status === 'DRAFT' ? 'پیش‌نمایش' : 'مشاهدهٔ جشن خصوصی'}
                    </Link>}
                  {item.status === 'ACTIVE' && (item.visibility === 'PRIVATE'
                    ? <p>دسترسی خصوصی</p>
                    : <>
                      <Link className="text-link" href={`/celebrations/${encodeURIComponent(item.slug)}`}>باز کردن صفحهٔ جشن</Link>
                      <InviteLink slug={item.slug} />
                    </>)}
                  {item.status === 'DRAFT' && item.managementRole === 'OWNER' && <details>
                    <summary>ویرایش اطلاعات جشن</summary>
                    <form className="dashboard-form" action={editDraft.bind(null, item.slug)}>
                      <label>عنوان جشن<input name="title" required maxLength={120} defaultValue={item.title} /></label>
                      <label>مناسبت<select name="occasion" defaultValue={item.occasion ?? 'OTHER'}>
                        {Object.entries(occasionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select></label>
                      <label>توضیحات<textarea name="description" rows={3} maxLength={2000} defaultValue={item.description ?? ''} /></label>
                      <CardPicker selected={item.cardTheme} beneficiary={item.beneficiary?.displayName} />
                      <SaveButton />
                    </form>
                  </details>}
                </li>
              ))}</ul>}
            {(index > 1 || (payload?.hasMore && index < 99999)) && <nav aria-label="صفحه‌های جشن‌ها">
              {index > 1 && <Link href={'/dashboard?' + query(index - 1)}>صفحهٔ قبل</Link>}
              <span aria-current="page"> صفحهٔ {index.toLocaleString('fa-IR')} </span>
              {payload?.hasMore && index < 99999 && <Link href={'/dashboard?' + query(index + 1)}>صفحهٔ بعد</Link>}
            </nav>}
          </section>
          <section aria-labelledby="new-celebration">
            <h2 id="new-celebration">ساخت کارت</h2>
            <p>طرح و متن کارت را انتخاب کنید و پیش‌نویس را در حساب ذخیره کنید.</p>
            <Link className="button button-primary" href="/create">ساخت کارت</Link>
            <h2>مناسبت‌های پیش رو</h2>
            {upcoming === null ? <p>دریافت یادآورها ممکن نشد.</p> : upcoming.length === 0 ? <p>یادآور آینده‌ای ثبت نشده است.</p> :
              <ul>{upcoming.map(row => <li key={row.id}>{occasionLabels[row.occasion]} · {row.recipientName} · یادآوری در {new Date(row.remindAt).toLocaleDateString('fa-IR', { timeZone: 'Asia/Tehran' })}</li>)}</ul>}
          </section>
        </div>
      </main>
    </div>
  );
}
