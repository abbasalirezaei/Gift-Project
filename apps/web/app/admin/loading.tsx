import { translator } from '../account/language';
import { browserLanguage } from '../interface-language';
import './style.css';

export default async function LoadingAdmin() {
  const locale = await browserLanguage();
  const t = translator(locale);
  return <main className="admin-page" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'} aria-busy="true">
    <header className="admin-heading"><h1>{t('مدیریت سایت', 'Site administration')}</h1></header>
    <p role="status">{t('در حال بارگیری اطلاعات…', 'Loading administration data…')}</p>
  </main>;
}
