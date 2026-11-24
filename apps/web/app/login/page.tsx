import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../components';
import { hasActiveSession } from '../session';
import { LoginForm } from './login-form';

export const metadata = { title: 'ورود | هم‌هدیه' };

export default async function LoginPage() {
  if (await hasActiveSession()) redirect('/dashboard');
  return <main className="auth-page">
    <section className="auth-panel" aria-labelledby="login-title">
      <Link href="/" className="brand-link"><Brand /></Link>
      <div className="auth-heading"><span className="eyebrow">ورود بدون رمز عبور</span><h1 id="login-title">با ایمیلت وارد شو</h1><p>یک کد شش‌رقمی برایت می‌فرستیم. این کد فقط ۱۰ دقیقه اعتبار دارد.</p></div>
      <LoginForm />
      <p className="auth-note">با ادامه، فقط یک حساب برای مدیریت جشن‌هایت ساخته می‌شود. رمز عبوری ذخیره نمی‌کنیم.</p>
    </section>
    <aside className="auth-art" aria-hidden="true"><div className="auth-envelope"><span>۶ رقم</span></div><p>یک کد کوتاه،<br /><strong>شروع یک جشن.</strong></p><i>✦</i><b>♥</b></aside>
  </main>;
}
