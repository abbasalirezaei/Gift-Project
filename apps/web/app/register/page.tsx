import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../components';
import { hasActiveSession } from '../session';
import { RegisterForm } from './register-form';
import { creationIntent } from '../template-selection';
import { participationLogin, participationReturn } from '../participation-return';

export const metadata = { title: 'ثبت‌نام | هم‌هدیه' };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ create?: string; theme?: string; mode?: string; returnTo?: string }> }) {
  const { create, theme, mode, returnTo } = await searchParams;
  const intent = creationIntent(create, theme, mode);
  const participation = participationReturn(returnTo);
  if (await hasActiveSession()) redirect(intent?.destination ?? participation ?? '/dashboard');
  const loginHref = intent ? `/login?${intent.authQuery}` : participationLogin(participation ?? '');
  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="register-title">
        <Link href="/" className="brand-link"><Brand /></Link>
        <div className="auth-heading"><h1 id="register-title">ساخت حساب</h1><p>بعد از انتخاب رمز، ایمیلت را با یک کد تأیید کن.</p></div>
        <RegisterForm successHref={`${loginHref}${loginHref.includes('?') ? '&' : '?'}registered=1`} />
        <p className="auth-switch">حساب داری؟ <Link className="text-link" href={loginHref}>وارد شو</Link></p>
      </section>
      <aside className="auth-art" aria-label="نکته‌ای برای شروع هم‌هدیه">
        <i aria-hidden="true">✦</i><b aria-hidden="true">◆</b>
        <div className="auth-envelope" aria-hidden="true"><span>برای تو</span></div>
        <p>یک هدیه، <strong>پر از یادها.</strong></p>
      </aside>
    </main>
  );
}
