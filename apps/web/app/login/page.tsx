import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../components';
import { hasActiveSession } from '../session';
import { LoginForm } from './login-form';
import { AccountForm } from './account-form';
import { creationIntent } from '../template-selection';
import { participationReturn } from '../participation-return';

export const metadata = { title: 'ورود | هم‌هدیه' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ registered?: string; reset?: string; create?: string; theme?: string; mode?: string; emailChanged?: string; returnTo?: string }> }) {
  const { registered, reset, create, theme, mode, emailChanged, returnTo } = await searchParams;
  const intent = creationIntent(create, theme, mode);
  const participation = participationReturn(returnTo);
  const destination = intent?.destination ?? participation ?? '/dashboard';
  const registrationQuery = intent?.authQuery ?? (participation ? new URLSearchParams({ returnTo: participation }).toString() : '');
  if (await hasActiveSession()) redirect(destination);
  return <main className="auth-page">
    <section className="auth-panel" aria-labelledby="login-title">
      <Link href="/" className="brand-link"><Brand /></Link>
      <div className="auth-heading"><h1 id="login-title">ورود به حساب</h1></div>
      {registered === '1' && <p role="status" className="form-message">ثبت‌نام کامل شد. با ایمیل و رمزت وارد شو.</p>}
      {emailChanged === '1' && <p role="status" className="form-message">ایمیل حساب به‌روز شد. با ایمیل جدید وارد شو.</p>}
      <AccountForm destination={destination} />
      {reset === '1' && <p role="status" className="form-message">رمز تغییر کرد. با رمز جدید وارد شو.</p>}
      <p><Link href="/login/reset" className="text-link">رمزت را فراموش کردی؟</Link></p>
      <p>حساب نداری؟ <Link href={registrationQuery ? `/register?${registrationQuery}` : '/register'} className="text-link">ثبت‌نام کن</Link></p>
      <details><summary>ورود کدی برای حساب‌های قبلی</summary><LoginForm destination={destination} /></details>
    </section>
    <aside className="auth-art" aria-hidden="true"><div className="auth-envelope" /></aside>
  </main>;
}
