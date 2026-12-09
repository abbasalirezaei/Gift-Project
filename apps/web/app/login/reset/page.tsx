import Link from 'next/link';
import { ResetForm } from './reset-form';
import { browserLanguage } from '../../interface-language';
import { translator } from '../../account/language';
import { AuthShell } from '../auth-shell';

export const metadata = { title: 'بازیابی رمز عبور | هم‌هدیه' };

export default async function ResetPage() {
  const locale = await browserLanguage();
  const t = translator(locale);
  return <AuthShell locale={locale} title={t('بازیابی رمز عبور', 'Reset your password')}>
    <ResetForm locale={locale} />
    <p className="auth-switch"><Link className="text-link" href="/login">{t('بازگشت به ورود', 'Back to sign-in')}</Link></p>
  </AuthShell>;
}
