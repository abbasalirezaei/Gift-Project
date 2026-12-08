import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { sessionCookie, sessionHeaders } from '../session';
import { giftApi } from '../data';
import { Button } from '../components';
import { AccountEmailForm } from './email-form';
import { translator } from './language';
import { languageCookie } from '../interface-language';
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
  if (response?.ok) {
    const locale = form.get('locale');
    if (locale === 'fa-IR' || locale === 'en-US') {
      (await cookies()).set(languageCookie, locale, { path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 31_536_000 });
    }
  }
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
  const t = translator(locale);
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  const amountFormat = new Intl.NumberFormat(locale);
  return <div className="account-history">
    <h3>{title}</h3>
    {items.length ? <ul>{items.map((item) => <li key={item.id}>
      <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
      <span>{locale === 'en-US' ? item.status.toLowerCase().replaceAll('_', ' ') : statusNames[item.status] ?? item.status}</span>
      <span><bdi>{amountFormat.format(BigInt(item.amount))} {item.currency}</bdi></span>
    </li>)}</ul> : <p>{t("هنوز سابقه‌ای ثبت نشده است.", "There is no history yet.")}</p>}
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
  const locale = user.preferredLocale === 'en-US' ? 'en-US' : 'fa-IR';
  const t = translator(locale);
  const numberFormat = new Intl.NumberFormat(locale);
  const sessionDate = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
  return <main className="account" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
    <div className="account-heading">
      <Link className="text-link" href="/dashboard">{t("بازگشت به داشبورد", "Back to dashboard")}</Link>
      <h1>{t("حساب کاربری", "Your account")}</h1>
      <Link href="/me/media">{t("رسانه‌های من", "My media")}</Link>
    </div>
    <nav className="account-actions" aria-label={t("بخش‌های تنظیمات حساب", "Account settings sections")}>
      <a href="#security">{t("امنیت", "Security")}</a><a href="#sessions">{t("نشست‌ها", "Sessions")}</a><a href="#notifications">{t("اعلان‌ها", "Notifications")}</a>
      <a href="#privacy">{t("حریم خصوصی", "Privacy")}</a><a href="#history">{t("تاریخچهٔ پرداخت", "Payment history")}</a><a href="#close">{t("بستن حساب", "Close account")}</a>
    </nav>
    <section className="account-section" aria-labelledby="account-profile-title">
      <h2 id="account-profile-title">{t("پروفایل", "Profile")}</h2>
      {user.avatarId && <img src={mediaImageUrl(user.avatarId)} width={96} height={96} alt={t("عکس پروفایل", "Profile picture")} referrerPolicy="no-referrer" />}
      <details><summary>{t("تغییر عکس پروفایل", "Change profile picture")}</summary><MediaAttachment /></details>
      <dl>
        <div><dt>{t("ایمیل", "Email")}</dt><dd><bdi>{user.email ?? t("ثبت نشده", "Not set")}</bdi>{user.emailVerifiedAt && <small>{t("تأیید شده", "Verified")}</small>}</dd></div>
        <div><dt>{t("شمارهٔ موبایل", "Mobile number")}</dt><dd><bdi>{user.phone ?? t("ثبت نشده", "Not set")}</bdi></dd></div>
      </dl>
      <form className="dashboard-form" action={updateProfile}>
        <label>{t("نام نمایشی", "Display name")}<input name="displayName" autoComplete="name" required maxLength={100} defaultValue={user.displayName} /></label>
        <Button type="submit" variant="secondary">{t("ذخیرهٔ نام", "Save name")}</Button>
      </form>
      <AccountEmailForm locale={locale} />
      {result === 'saved' && <p role="status">{t("نام شما ذخیره شد.", "Your name was saved.")}</p>}
      {result === 'error' && <p role="alert">{t("ذخیرهٔ نام انجام نشد.", "Could not save your name.")}</p>}
    </section>
    <section id="notifications" className="account-section" aria-labelledby="account-preferences-title">
      <h2 id="account-preferences-title">{t("ترجیحات", "Preferences")}</h2>
      <form className="dashboard-form" action={updatePreferences}>
        <label>{t("زبان رابط تنظیمات", "Settings language")}
          <select name="locale" defaultValue={user.preferredLocale}>
            <option value="fa-IR">فارسی</option>
            <option value="en-US" lang="en">English</option>
          </select>
        </label>
        <label className="account-checkbox"><input name="emailNotificationsEnabled" type="checkbox" defaultChecked={user.emailNotificationsEnabled} /> {t("دریافت اعلان‌های ایمیلی", "Receive email notifications")}</label>
        <p className="account-note">{t("این انتخاب برای اعلان‌های اختیاری ذخیره می‌شود. پیام‌های امنیتی حساب جداگانه ارسال می‌شوند.", "This controls optional notifications. Security emails are sent separately.")}</p>
        <Button type="submit" variant="secondary">{t("ذخیرهٔ ترجیحات", "Save preferences")}</Button>
      </form>
      {result === 'preferences-saved' && <p role="status">{t("ترجیحات ذخیره شدند.", "Preferences saved.")}</p>}
      {result === 'preferences-error' && <p role="alert">{t("ذخیرهٔ ترجیحات انجام نشد.", "Could not save preferences.")}</p>}
    </section>
    <section id="security" className="account-section" aria-labelledby="account-security-title">
      <h2 id="account-security-title">{t("امنیت حساب", "Account security")}</h2>
      <Link className="text-link" href="/login/reset">{t("تغییر رمز از طریق ایمیل", "Reset password by email")}</Link>
    </section>
    <section id="sessions" className="account-section" aria-labelledby="account-sessions-title">
      <h2 id="account-sessions-title">{t("نشست‌های حساب", "Account sessions")}</h2>
      <p>{t("نشست‌های فعال: ", "Active sessions: ")}{numberFormat.format(sessions)}</p>
      {activeSessions ? <div className="account-history"><ul>{activeSessions.items.map(item => <li key={item.id}>
        <p>{item.current ? t("نشست فعلی", "Current session") : t("نشست دیگر", "Other session")} · {t("ورود در ", "Signed in ")}<time dateTime={item.createdAt}>{sessionDate.format(new Date(item.createdAt))}</time></p>
        <p>{t("انقضا ", "Expires ")}<time dateTime={item.expiresAt}>{sessionDate.format(new Date(item.expiresAt))}</time></p>
        {!item.current && <form action={revokeSession.bind(null, item.id)}><Button type="submit" variant="secondary">{t("بستن این نشست", "Revoke this session")}</Button></form>}
      </li>)}</ul></div> : <p role="status">{t("بارگیری فهرست نشست‌ها ممکن نشد.", "Could not load active sessions.")}</p>}
      <div className="account-actions">
        <form action={revokeSessions}>
          <Button type="submit" variant="secondary" disabled={sessions <= 1}>{t("خروج از دستگاه‌های دیگر", "Sign out other devices")}</Button>
        </form>
      </div>
      {result === 'revoked' && <p role="status">{t("نشست‌های دیگر بسته شدند.", "Other sessions were revoked.")}</p>}
      {result === 'revoked-one' && <p role="status">{t("نشست بسته شد.", "Session revoked.")}</p>}
      {result === 'revoke-error' && <p role="alert">{t("بستن نشست‌ها انجام نشد.", "Could not revoke the session.")}</p>}
    </section>
    <section id="privacy" className="account-section" aria-labelledby="account-privacy-title">
      <h2 id="account-privacy-title">{t("حریم خصوصی", "Privacy")}</h2>
      <p>{t("سطح دسترسی هر جشن در تنظیمات همان جشن تعیین می‌شود. از داشبورد می‌توانید جشن‌ها و پیوندهای اشتراک آن‌ها را مدیریت کنید.", "Each celebration has its own visibility settings. Manage celebrations and sharing links from the dashboard.")}</p>
      <div className="account-actions"><Link href="/dashboard">{t("مدیریت جشن‌ها", "Manage celebrations")}</Link><Link href="/privacy">{t("سیاست حریم خصوصی", "Privacy policy")}</Link></div>
    </section>
    <section id="history" className="account-section" aria-labelledby="account-history-title">
      <h2 id="account-history-title">{t("تاریخچهٔ خریدها و پرداخت‌ها", "Purchases and payments")}</h2>
      <p className="account-note">{t("تا ۲۰ مورد اخیر از هر بخش نمایش داده می‌شود.", "Up to 20 recent entries are shown in each section.")}</p>
      <History items={purchases} title={t("خرید پلن", "Plan purchases")} locale={locale} />
      <History items={payments} title={t("پرداخت‌های هدیه", "Gift payments")} locale={locale} />
    </section>
    <section id="close" className="account-section" aria-labelledby="account-close-title">
      <h2 id="account-close-title">{t("بستن حساب", "Close account")}</h2>
      <p>{t("دسترسی حساب و نشست‌ها بسته می‌شوند. جشن‌ها و سوابق پرداخت باقی می‌مانند.", "Closing your account ends all sessions. Celebrations and payment records are retained.")}</p>
      <details open={result === 'close-error' || undefined}>
        <summary>{t("تأیید بستن حساب", "Confirm account closure")}</summary>
        <form className="dashboard-form" action={closeAccount}>
          <label>{t("رمز فعلی", "Current password")}<input type="password" name="password" autoComplete="current-password" maxLength={128} required /></label>
          <label className="account-checkbox"><input type="checkbox" name="confirmClose" required /> {t("می‌خواهم حسابم بسته شود.", "I want to close my account.")}</label>
          <Button type="submit" variant="secondary">{t("بستن حساب", "Close account")}</Button>
        </form>
        {result === 'close-error' && <p role="alert">{t("حساب بسته نشد. رمز یا وضعیت حساب را بررسی کنید.", "Could not close the account. Check your password and account status.")}</p>}
      </details>
    </section>
  </main>;
}
