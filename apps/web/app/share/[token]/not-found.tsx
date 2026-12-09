import Link from 'next/link';
import { translator } from '../../account/language';
import { browserLanguage } from '../../interface-language';
import { AuthShell } from '../../login/auth-shell';

export default async function ShareNotFound() {
  const locale = await browserLanguage();
  const t = translator(locale);
  return <AuthShell locale={locale} title={t('پیوند جشن در دسترس نیست', 'This celebration link is unavailable')}
    description={t('از میزبان بخواهید پیوند تازه‌ای برایتان بفرستد.', 'Ask the host to send you a new link.')}>
    <Link href="/" className="button button-secondary">{t('بازگشت به صفحهٔ اصلی', 'Back to home')}</Link>
  </AuthShell>;
}
