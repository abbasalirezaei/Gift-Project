import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { sessionCookie, sessionHeaders } from '../session';
import { giftApi } from '../data';
import { Button } from '../components';
import { AccountEmailForm } from './email-form';
import { MediaAttachment } from '../media/attachment';
import { mediaImageUrl } from '../media/urls';
import '../dashboard/dashboard.css';
import './account.css';

type RecordItem = { id: string; amount: string; currency: string; status: string; createdAt: string };
type AccountDetails = {
  profile: { displayName: string; email: string | null; emailVerifiedAt: string | null; phone: string | null; preferredLocale: string; emailNotificationsEnabled: boolean; avatarId?: string | null };
  sessions: number;
  payments: RecordItem[];
  purchases: RecordItem[];
};

const statusNames: Record<string, string> = {
  CREATED: 'ایجادشده', PENDING: 'در انتظار', PAID: 'پرداخت‌شده', ACTIVE: 'فعال',
  SUCCEEDED: 'موفق', FAILED: 'ناموفق', REFUNDED: 'مستردشده', EXPIRED: 'منقضی‌شده',
  CANCELLED: 'لغوشده', CANCELED: 'لغوشده',
};
const numberFormat = new Intl.NumberFormat('fa-IR');
const sessionDate = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
type Session = { id: string; createdAt: string; expiresAt: string; current: boolean };

async function updateProfile(form: FormData) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi('account/profile', {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ displayName: form.get('displayName') }),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  redirect(response?.ok ? '/account?result=saved' : '/account?result=error');
}

async function revokeSessions() {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi('account/sessions/revoke-others', { method: 'POST', headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  redirect(response?.ok ? '/settings?result=revoked#sessions' : '/settings?result=revoke-error#sessions');
}

async function revokeSession(id: string) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi(`account/sessions/${encodeURIComponent(id)}/revoke`, { method: 'POST', headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  redirect(response?.ok ? '/settings?result=revoked-one#sessions' : '/settings?result=revoke-error#sessions');
}

async function updatePreferences(form: FormData) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi('account/preferences', {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ locale: form.get('locale'), emailNotificationsEnabled: form.get('emailNotificationsEnabled') === 'on' }),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  redirect(response?.ok ? '/settings?result=preferences-saved#notifications' : '/settings?result=preferences-error#notifications');
}

async function closeAccount(form: FormData) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  if (form.get('confirmClose') !== 'on') redirect('/settings?result=close-error#close');
  const response = await giftApi('account/close', {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ password: form.get('password') }),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (!response?.ok) redirect('/settings?result=close-error#close');
  (await cookies()).delete(sessionCookie);
  redirect('/');
}

function History({ items, title, locale }: { items: RecordItem[]; title: string; locale: string }) {
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  const amountFormat = new Intl.NumberFormat(locale);
  return <div className="account-history">
    <h3>{title}</h3>
    {items.length ? <ul>{items.map((item) => <li key={item.id}>
      <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
      <span>{statusNames[item.status] ?? item.status}</span>
      <span><bdi>{amountFormat.format(BigInt(item.amount))} {item.currency}</bdi></span>
    </li>)}</ul> : <p>هنوز سابقه‌ای ثبت نشده است.</p>}
  </div>;
}

export default async function Account({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const [response, sessionResponse] = await Promise.all([
    giftApi('account', { headers }).catch(() => null),
    giftApi('account/sessions', { headers }).catch(() => null),
  ]);
  if (response?.status === 401) redirect('/login');
  if (!response?.ok) return <main><p role="alert">اطلاعات حساب موقتاً در دسترس نیست.</p></main>;
  const { profile: user, sessions, payments, purchases }: AccountDetails = await response.json();
  const activeSessions: { items: Session[] } | null = sessionResponse?.ok ? await sessionResponse.json() : null;
  const { result } = await searchParams;
  return <main className="account">
    <div className="account-heading">
      <Link className="text-link" href="/dashboard">بازگشت به داشبورد</Link>
      <h1>حساب کاربری</h1>
      <Link href="/me/media">رسانه‌های من</Link>
    </div>
    <nav className="account-actions" aria-label="بخش‌های تنظیمات حساب">
      <a href="#security">امنیت</a><a href="#sessions">نشست‌ها</a><a href="#notifications">اعلان‌ها</a>
      <a href="#privacy">حریم خصوصی</a><a href="#history">تاریخچهٔ پرداخت</a><a href="#close">بستن حساب</a>
    </nav>
    <section className="account-section" aria-labelledby="account-profile-title">
      <h2 id="account-profile-title">پروفایل</h2>
      {user.avatarId && <img src={mediaImageUrl(user.avatarId)} width={96} height={96} alt="عکس پروفایل" referrerPolicy="no-referrer" />}
      <details><summary>تغییر عکس پروفایل</summary><MediaAttachment /></details>
      <dl>
        <div><dt>ایمیل</dt><dd><bdi>{user.email ?? 'ثبت نشده'}</bdi>{user.emailVerifiedAt && <small>تأیید شده</small>}</dd></div>
        <div><dt>شمارهٔ موبایل</dt><dd><bdi>{user.phone ?? 'ثبت نشده'}</bdi></dd></div>
      </dl>
      <form className="dashboard-form" action={updateProfile}>
        <label>نام نمایشی<input name="displayName" autoComplete="name" required maxLength={100} defaultValue={user.displayName} /></label>
        <Button type="submit" variant="secondary">ذخیرهٔ نام</Button>
      </form>
      <AccountEmailForm />
      {result === 'saved' && <p role="status">نام شما ذخیره شد.</p>}
      {result === 'error' && <p role="alert">ذخیرهٔ نام انجام نشد.</p>}
    </section>
    <section id="notifications" className="account-section" aria-labelledby="account-preferences-title">
      <h2 id="account-preferences-title">ترجیحات</h2>
      <form className="dashboard-form" action={updatePreferences}>
        <label>زبان نمایش تاریخ و مبلغ
          <select name="locale" defaultValue={user.preferredLocale}>
            <option value="fa-IR">فارسی</option>
            <option value="en-US" lang="en">English</option>
          </select>
        </label>
        <label className="account-checkbox"><input name="emailNotificationsEnabled" type="checkbox" defaultChecked={user.emailNotificationsEnabled} /> دریافت اعلان‌های ایمیلی</label>
        <p className="account-note">این انتخاب برای اعلان‌های اختیاری ذخیره می‌شود. پیام‌های امنیتی حساب جداگانه ارسال می‌شوند.</p>
        <Button type="submit" variant="secondary">ذخیرهٔ ترجیحات</Button>
      </form>
      {result === 'preferences-saved' && <p role="status">ترجیحات ذخیره شدند.</p>}
      {result === 'preferences-error' && <p role="alert">ذخیرهٔ ترجیحات انجام نشد.</p>}
    </section>
    <section id="security" className="account-section" aria-labelledby="account-security-title">
      <h2 id="account-security-title">امنیت حساب</h2>
      <Link className="text-link" href="/login/reset">تغییر رمز از طریق ایمیل</Link>
    </section>
    <section id="sessions" className="account-section" aria-labelledby="account-sessions-title">
      <h2 id="account-sessions-title">نشست‌های حساب</h2>
      <p>نشست‌های فعال: {numberFormat.format(sessions)}</p>
      {activeSessions ? <div className="account-history"><ul>{activeSessions.items.map(item => <li key={item.id}>
        <p>{item.current ? 'نشست فعلی' : 'نشست دیگر'} · ورود در <time dateTime={item.createdAt}>{sessionDate.format(new Date(item.createdAt))}</time></p>
        <p>انقضا <time dateTime={item.expiresAt}>{sessionDate.format(new Date(item.expiresAt))}</time></p>
        {!item.current && <form action={revokeSession.bind(null, item.id)}><Button type="submit" variant="secondary">بستن این نشست</Button></form>}
      </li>)}</ul></div> : <p role="status">بارگیری فهرست نشست‌ها ممکن نشد.</p>}
      <div className="account-actions">
        <form action={revokeSessions}>
          <Button type="submit" variant="secondary" disabled={sessions <= 1}>خروج از دستگاه‌های دیگر</Button>
        </form>
      </div>
      {result === 'revoked' && <p role="status">نشست‌های دیگر بسته شدند.</p>}
      {result === 'revoked-one' && <p role="status">نشست بسته شد.</p>}
      {result === 'revoke-error' && <p role="alert">بستن نشست‌ها انجام نشد.</p>}
    </section>
    <section id="privacy" className="account-section" aria-labelledby="account-privacy-title">
      <h2 id="account-privacy-title">حریم خصوصی</h2>
      <p>سطح دسترسی هر جشن در تنظیمات همان جشن تعیین می‌شود. از داشبورد می‌توانید جشن‌ها و پیوندهای اشتراک آن‌ها را مدیریت کنید.</p>
      <div className="account-actions"><Link href="/dashboard">مدیریت جشن‌ها</Link><Link href="/privacy">سیاست حریم خصوصی</Link></div>
    </section>
    <section id="history" className="account-section" aria-labelledby="account-history-title">
      <h2 id="account-history-title">تاریخچهٔ خریدها و پرداخت‌ها</h2>
      <p className="account-note">تا ۲۰ مورد اخیر از هر بخش نمایش داده می‌شود.</p>
      <History items={purchases} title="خرید پلن" locale={user.preferredLocale} />
      <History items={payments} title="پرداخت‌های هدیه" locale={user.preferredLocale} />
    </section>
    <section id="close" className="account-section" aria-labelledby="account-close-title">
      <h2 id="account-close-title">بستن حساب</h2>
      <p>دسترسی حساب و نشست‌ها بسته می‌شوند. جشن‌ها و سوابق پرداخت باقی می‌مانند.</p>
      <details open={result === 'close-error' || undefined}>
        <summary>تأیید بستن حساب</summary>
        <form className="dashboard-form" action={closeAccount}>
          <label>رمز فعلی<input type="password" name="password" autoComplete="current-password" maxLength={128} required /></label>
          <label className="account-checkbox"><input type="checkbox" name="confirmClose" required /> می‌خواهم حسابم بسته شود.</label>
          <Button type="submit" variant="secondary">بستن حساب</Button>
        </form>
        {result === 'close-error' && <p role="alert">حساب بسته نشد. رمز یا وضعیت حساب را بررسی کنید.</p>}
      </details>
    </section>
  </main>;
}
