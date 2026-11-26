import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../components';
import { hasActiveSession } from '../session';
import { RegisterForm } from './register-form';

export const metadata = { title: 'ثبت‌نام | هم‌هدیه' };

export default async function RegisterPage() {
  if (await hasActiveSession()) redirect('/dashboard');
  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="register-title">
        <Link href="/" className="brand-link"><Brand /></Link>
        <div className="auth-heading"><h1 id="register-title">ساخت حساب</h1><p>بعد از انتخاب رمز، ایمیلت را با یک کد تأیید کن.</p></div>
        <RegisterForm />
        <p className="auth-switch">حساب داری؟ <Link className="text-link" href="/login">وارد شو</Link></p>
      </section>
      <aside className="auth-art" aria-label="نکته‌ای برای شروع هم‌هدیه">
        <i aria-hidden="true">✦</i><b aria-hidden="true">◆</b>
        <div className="auth-envelope" aria-hidden="true"><span>برای تو</span></div>
        <p>یک هدیه، <strong>پر از یادها.</strong></p>
      </aside>
    </main>
  );
}
