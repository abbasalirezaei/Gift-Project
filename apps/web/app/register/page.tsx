import Link from 'next/link';
import { redirect } from 'next/navigation';
import { hasActiveSession } from '../session';
import { RegisterForm } from './register-form';
import { creationIntent } from '../template-selection';
import { participationLogin, participationReturn } from '../participation-return';
import { browserLanguage } from '../interface-language';
import { translator } from '../account/language';
import { AuthShell } from '../login/auth-shell';

export const metadata = { title: 'ثبت‌نام | هم‌هدیه' };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ create?: string; theme?: string; mode?: string; template?: string; returnTo?: string }> }) {
  const { create, theme, mode, template, returnTo } = await searchParams;
  const intent = creationIntent(create, theme, mode, template);
  const participation = participationReturn(returnTo);
  if (await hasActiveSession()) redirect(intent?.destination ?? participation ?? '/dashboard');
  const loginHref = intent ? `/login?${intent.authQuery}` : participationLogin(participation ?? '');
  const locale = await browserLanguage();
  const t = translator(locale);
  return <AuthShell locale={locale} title={t('ساخت حساب', 'Create an account')}
    description={t('بعد از انتخاب رمز، ایمیلت را با یک کد تأیید کن.', 'Choose a password, then verify your email with a code.')}
    preview={<p>{t('یک هدیه،', 'A gift')} <strong>{t('پر از یادها.', 'full of memories.')}</strong></p>}>
    <RegisterForm locale={locale} successHref={`${loginHref}${loginHref.includes('?') ? '&' : '?'}registered=1`} />
    <p className="auth-switch">{t('حساب داری؟', 'Already have an account?')} <Link className="text-link" href={loginHref}>{t('وارد شو', 'Sign in')}</Link></p>
  </AuthShell>;
}
