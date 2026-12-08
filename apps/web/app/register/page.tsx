import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../components';
import { hasActiveSession } from '../session';
import { RegisterForm } from './register-form';
import { creationIntent } from '../template-selection';
import { participationLogin, participationReturn } from '../participation-return';
import { browserLanguage } from '../interface-language';
import { translator } from '../account/language';

export const metadata = { title: 'ثبت‌نام | هم‌هدیه' };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ create?: string; theme?: string; mode?: string; returnTo?: string }> }) {
  const { create, theme, mode, returnTo } = await searchParams;
  const intent = creationIntent(create, theme, mode);
  const participation = participationReturn(returnTo);
  if (await hasActiveSession()) redirect(intent?.destination ?? participation ?? '/dashboard');
  const loginHref = intent ? `/login?${intent.authQuery}` : participationLogin(participation ?? '');
  const locale = await browserLanguage();
  const t = translator(locale);
  return (
    <main className="auth-page" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
      <section className="auth-panel" aria-labelledby="register-title">
        <Link href="/" className="brand-link"><Brand /></Link>
        <div className="auth-heading"><h1 id="register-title">{t('ساخت حساب', 'Create an account')}</h1><p>{t('بعد از انتخاب رمز، ایمیلت را با یک کد تأیید کن.', 'Choose a password, then verify your email with a code.')}</p></div>
        <RegisterForm locale={locale} successHref={`${loginHref}${loginHref.includes('?') ? '&' : '?'}registered=1`} />
        <p className="auth-switch">{t('حساب داری؟', 'Already have an account?')} <Link className="text-link" href={loginHref}>{t('وارد شو', 'Sign in')}</Link></p>
      </section>
      <aside className="auth-art" aria-hidden="true">
        <i aria-hidden="true">✦</i><b aria-hidden="true">◆</b>
        <div className="auth-envelope" aria-hidden="true"><span>{t('برای تو', 'For you')}</span></div>
        <p>{t('یک هدیه،', 'A gift')} <strong>{t('پر از یادها.', 'full of memories.')}</strong></p>
      </aside>
    </main>
  );
}
