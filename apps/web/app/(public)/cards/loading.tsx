import { translator } from '../../account/language';
import { PublicFooter, PublicHeader } from '../../homepage';
import { browserLanguage } from '../../interface-language';
import '../public.css';
import './gallery.css';

export default async function GalleryLoading() {
  const locale = await browserLanguage();
  const t = translator(locale);
  return <div className="public-guide illustrated-gallery" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
    <PublicHeader pathname="/cards" locale={locale} />
    <main className="public-guide-width public-guide-main" aria-busy="true">
      <h1>{t('گالری کارت‌های گروهی', 'Group card gallery')}</h1>
      <p role="status">{t('در حال بارگیری طرح‌ها…', 'Loading designs…')}</p>
      <div className="occasion-gallery-grid" aria-hidden="true">
        {[1, 2, 3].map(key => <div key={key} className="ds-skeleton gallery-loading-card" />)}
      </div>
    </main>
    <PublicFooter locale={locale} />
  </div>;
}
