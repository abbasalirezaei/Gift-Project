import Link from 'next/link';
import { redirect } from 'next/navigation';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { AccountImage } from '../../account/account-image';
import { AccountShell } from '../../account/account-shell';
import { translator } from '../../account/language';
import { interfaceLanguage } from '../../interface-language';
import { LibraryUpload } from './library-upload';
import { mediaImageUrl } from '../../media/urls';

export default async function MediaLibraryPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const { cursor } = await searchParams;
  const query = typeof cursor === 'string' ? `?cursor=${encodeURIComponent(cursor)}` : '';
  const [response, locale] = await Promise.all([
    giftApi(`media${query}`, { headers }).catch(() => null),
    interfaceLanguage(headers),
  ]);
  if (response?.status === 401) redirect('/login');
  const page = response?.ok ? await response.json() as { items: { id: string; originalName: string | null; createdAt: string }[]; nextCursor: string | null } : null;
  const t = translator(locale);
  const date = new Intl.DateTimeFormat(locale === 'en-US' ? 'en-US' : 'fa-IR-u-ca-persian', { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  return <AccountShell locale={locale} area="media" title={t('رسانه‌های من', 'My media')}>
    <section className="account-section" aria-labelledby="library-upload-title">
      <h2 id="library-upload-title">{t('افزودن تصویر', 'Add an image')}</h2>
      <LibraryUpload />
    </section>
    <section className="account-section" aria-labelledby="library-items-title">
      <h2 id="library-items-title">{t('تصاویر بارگذاری‌شده', 'Uploaded images')}</h2>
      {!page ? <p role="alert">{t('فهرست رسانه‌ها در دسترس نیست.', 'The media library is unavailable.')} <Link href="/me/media">{t('تلاش دوباره', 'Try again')}</Link></p> :
        page.items.length === 0 ? <p className="account-empty">{t('تصویری برای نمایش وجود ندارد.', 'No images to display.')}</p> :
          <ul className="account-media-grid" role="list">
            {page.items.map(item => {
              const label = item.originalName || t('تصویر', 'Image');
              return <li key={item.id}>
                <AccountImage src={mediaImageUrl(item.id)} alt={label} locale={locale} />
                <div className="account-media-caption">
                  <strong><bdi>{label}</bdi></strong>
                  <time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
                </div>
              </li>;
            })}
          </ul>}
      {page && (cursor || page.nextCursor) && <nav className="account-actions" aria-label={t('صفحه‌بندی تصاویر', 'Image pagination')}>
        {cursor && <Link className="button button-secondary" href="/me/media">{t('ابتدای فهرست', 'First page')}</Link>}
        {page.nextCursor && <Link className="button button-secondary" href={`/me/media?cursor=${encodeURIComponent(page.nextCursor)}`}>{t('صفحهٔ بعد', 'Next page')}</Link>}
      </nav>}
    </section>
  </AccountShell>;
}
