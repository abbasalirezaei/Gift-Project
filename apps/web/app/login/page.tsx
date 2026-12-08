import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../components';
import { hasActiveSession } from '../session';
import { LoginForm } from './login-form';
import { AccountForm } from './account-form';
import { creationIntent } from '../template-selection';
import { participationReturn } from '../participation-return';
import { browserLanguage } from '../interface-language';
import { translator } from '../account/language';

export const metadata = { title: 'ورود | هم‌هدیه' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ registered?: string; reset?: string; create?: string; theme?: string; mode?: string; emailChanged?: string; returnTo?: string }> }) {
  const { registered, reset, create, theme, mode, emailChanged, returnTo } = await searchParams;
  const intent = creationIntent(create, theme, mode);
  const participation = participationReturn(returnTo);
  const destination = intent?.destination ?? participation ?? '/dashboard';
  const registrationQuery = intent?.authQuery ?? (participation ? new URLSearchParams({ returnTo: participation }).toString() : '');
  if (await hasActiveSession()) redirect(destination);
  const locale = await browserLanguage();
  const t = translator(locale);
  return <main className="auth-page" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
    <section className="auth-panel" aria-labelledby="login-title">
      <Link href="/" className="brand-link"><Brand /></Link>
      <div className="auth-heading"><h1 id="login-title">{t('ورود به حساب', 'Sign in to your account')}</h1></div>
      {registered === '1' && <p role="status" className="form-message">{t('ثبت‌نام کامل شد. با ایمیل و رمزت وارد شو.', 'Your account is ready. Sign in with your email and password.')}</p>}
      {emailChanged === '1' && <p role="status" className="form-message">{t('ایمیل حساب به‌روز شد. با ایمیل جدید وارد شو.', 'Your email was updated. Sign in with the new address.')}</p>}
      <AccountForm destination={destination} locale={locale} />
      {reset === '1' && <p role="status" className="form-message">{t('رمز تغییر کرد. با رمز جدید وارد شو.', 'Your password was reset. Sign in with the new password.')}</p>}
      <p><Link href="/login/reset" className="text-link">{t('رمزت را فراموش کردی؟', 'Forgot your password?')}</Link></p>
      <p>{t('حساب نداری؟', 'Need an account?')} <Link href={registrationQuery ? `/register?${registrationQuery}` : '/register'} className="text-link">{t('ثبت‌نام کن', 'Register')}</Link></p>
      <details><summary>{t('ورود کدی برای حساب‌های قبلی', 'Sign in with an email code')}</summary><LoginForm destination={destination} locale={locale} /></details>
    </section>
    <aside className="auth-art" aria-hidden="true"><div className="auth-envelope" /></aside>
  </main>;
}
