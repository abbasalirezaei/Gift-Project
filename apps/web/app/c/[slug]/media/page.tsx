import { browserLanguage } from '../../../interface-language';
import { translator } from '../../../account/language';
import '../../../celebrations/card.css';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi } from '../../../data';
import { mediaImageUrl } from '../../../media/urls';
import { Card } from '../../../ui';

export default async function CelebrationMediaPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ cursor?: string }>;
}) {
  const locale = await browserLanguage();
  const t = translator(locale);
  const { slug } = await params;
  const { cursor } = await searchParams;
  const encoded = encodeURIComponent(slug);
  const base = `/c/${encoded}`;
  const query = typeof cursor === 'string' ? `?cursor=${encodeURIComponent(cursor)}` : '';
  const response = await giftApi(`celebrations/${encoded}/media${query}`).catch(() => null);
  if (response?.status === 404) notFound();
  const page = response?.ok ? await response.json() as { items: { id: string }[]; nextCursor: string | null } : null;
  return <main className="celebration-page" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <nav className="celebration-nav" aria-label={t("ناوبری جشن", "Celebration navigation")}><Link href={base}>{t("بازگشت به جشن", "Back to the celebration")}</Link></nav>
    <h1>{t("رسانه‌های جشن", "Celebration media")}</h1>
    {!page && <p className="participant-notice" role="status">{t("بارگیری رسانه‌ها انجام نشد.", "Could not load media.")} <Link href={`${base}/media`}>{t("ابتدای فهرست", "First page")}</Link></p>}
    {page && !page.items.length && <p>{t("تصویر عمومی برای نمایش وجود ندارد.", "There are no public images.")}</p>}
    <div className="participant-gallery">{page?.items.map(({ id }) => <Card key={id}><img src={mediaImageUrl(id, slug)} alt={t("تصویر جشن", "Celebration image")} loading="lazy"
      style={{ maxWidth: '100%', maxHeight: '20rem', objectFit: 'contain' }} /></Card>)}</div>
    {cursor && <Link href={`${base}/media`}>{t("ابتدای فهرست", "First page")}</Link>}
    {page?.nextCursor && <Link href={`${base}/media?cursor=${encodeURIComponent(page.nextCursor)}`}>{t("صفحهٔ بعد", "Next page")}</Link>}
  </main>;
}
