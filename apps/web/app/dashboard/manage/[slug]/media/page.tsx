import { ManagementNotice, ManagementPagination } from '../management-records';
import { translator } from '../../../../account/language';
import { redirect } from 'next/navigation';
import { giftApi } from '../../../../data';
import { mediaImageUrl } from '../../../../media/urls';
import { sessionHeaders } from '../../../../session';
import { ManagementPage, managementRead, managementLocale } from '../management-page';

export default async function ManageMedia({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ cursor?: string; result?: string }>;
}) {
  const locale = await managementLocale();
  const t = translator(locale);
  const { slug } = await params;
  const { cursor, result } = await searchParams;
  const encoded = encodeURIComponent(slug);
  const path = `/dashboard/manage/${encoded}/media`;
  const suffix = typeof cursor === 'string' ? `?cursor=${encodeURIComponent(cursor)}` : '';
  const page = await managementRead<{ title: string; status: string; items: { id: string }[]; nextCursor: string | null }>(slug, `media${suffix}`);
  async function detach(id: string, form: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const response = await giftApi(`owner/celebrations/${encoded}/media/${encodeURIComponent(id)}/detach`, {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ confirmed: form.has('confirmed') }),
    }).catch(() => null);
    redirect(`${path}?result=${response?.ok ? 'saved' : 'error'}`);
  }
  return <ManagementPage current="media" locale={locale} slug={slug} title={t("مدیریت رسانه‌های جشن", "Manage celebration media")}>
    {result === 'saved' && <p role="status"> {t("تصویر از جشن برداشته شد.", "Image detached from the celebration.")} </p>}
    {result === 'error' && <p role="alert"> {t("برداشتن تصویر انجام نشد.", "Could not detach the image.")} </p>}
    {!page && <ManagementNotice error>{t("بارگیری رسانه‌ها انجام نشد.", "Could not load media.")}</ManagementNotice>}
    {page?.items.length === 0 && <ManagementNotice> {t("تصویری به جشن پیوست نشده است.", "There are no images attached to this celebration.")} </ManagementNotice>}
    <div className="manage-media-grid">{page?.items.map(asset => <article className="manage-section" key={asset.id}>
      <img src={mediaImageUrl(asset.id, slug)} alt={t("تصویر پیوست‌شده به جشن", "Image attached to the celebration")} loading="lazy"
        style={{ maxWidth: '100%', maxHeight: '16rem', objectFit: 'contain' }} />
      {page.status !== 'CLOSED' && <details><summary> {t("برداشتن تصویر از جشن", "Detach image from the celebration")} </summary>
        <form action={detach.bind(null, asset.id)}>
          <label><input type="checkbox" name="confirmed" required /> {t("برداشتن از جلد و پیام‌های این جشن را تأیید می‌کنم", "I confirm removal from the cover and messages for this celebration")} </label>
          <button className="button"> {t("برداشتن تصویر", "Detach image")} </button>
        </form>
      </details>}
    </article>)}</div>
    <ManagementPagination locale={locale} first={cursor ? path : undefined}
        next={page?.nextCursor ? `${path}?cursor=${encodeURIComponent(page.nextCursor)}` : undefined} />
  </ManagementPage>;
}
