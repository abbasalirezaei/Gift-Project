import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../components';
import { hasActiveSession } from '../session';
import { LoginForm } from './login-form';
import { AccountForm } from './account-form';

export const metadata = { title: 'ورود | هم‌هدیه' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ registered?: string }> }) {
  if (await hasActiveSession()) redirect('/dashboard');
  const { registered } = await searchParams;
  return <main className="auth-page">
    <section className="auth-panel" aria-labelledby="login-title">
      <Link href="/" className="brand-link"><Brand /></Link>
      <div className="auth-heading"><h1 id="login-title">ورود به حساب</h1></div>
      {registered === '1' && <p role="status" className="form-message">ثبت‌نام کامل شد. با ایمیل و رمزت وارد شو.</p>}
      <AccountForm />
      <p>حساب نداری؟ <Link href="/register" className="text-link">ثبت‌نام کن</Link></p>
      <details><summary>ورود کدی برای حساب‌های قبلی</summary><LoginForm /></details>
    </section>
    <aside className="auth-art" aria-hidden="true"><div className="auth-envelope" /></aside>
  </main>;
}
