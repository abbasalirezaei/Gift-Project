import Link from 'next/link';
import { Brand } from '../../components';
import { ResetForm } from './reset-form';
import { browserLanguage } from '../../interface-language';
import { translator } from '../../account/language';

export const metadata = { title: 'بازیابی رمز عبور | هم‌هدیه' };

export default async function ResetPage() {
  const locale = await browserLanguage();
  const t = translator(locale);
  return <main className="auth-page" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
    <section className="auth-panel">
      <Link href="/" className="brand-link"><Brand /></Link>
      <div className="auth-heading"><h1>{t('بازیابی رمز عبور', 'Reset your password')}</h1></div>
      <ResetForm locale={locale} />
      <p><Link className="text-link" href="/login">{t('بازگشت به ورود', 'Back to sign-in')}</Link></p>
    </section>
  </main>;
}
