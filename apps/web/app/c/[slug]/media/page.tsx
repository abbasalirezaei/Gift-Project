import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi } from '../../../data';
import { mediaImageUrl } from '../../../media/urls';
import { Card } from '../../../ui';

export default async function CelebrationMediaPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ cursor?: string }>;
}) {
  const { slug } = await params;
  const { cursor } = await searchParams;
  const encoded = encodeURIComponent(slug);
  const base = `/c/${encoded}`;
  const query = typeof cursor === 'string' ? `?cursor=${encodeURIComponent(cursor)}` : '';
  const response = await giftApi(`celebrations/${encoded}/media${query}`).catch(() => null);
  if (response?.status === 404) notFound();
  const page = response?.ok ? await response.json() as { items: { id: string }[]; nextCursor: string | null } : null;
  return <main className="celebration-page">
    <nav className="celebration-nav" aria-label="ناوبری جشن"><Link href={base}>بازگشت به جشن</Link></nav>
    <h1>رسانه‌های جشن</h1>
    {!page && <p role="status">بارگیری رسانه‌ها انجام نشد. <Link href={`${base}/media`}>ابتدای فهرست</Link></p>}
    {page && !page.items.length && <p>تصویر عمومی برای نمایش وجود ندارد.</p>}
    {page?.items.map(({ id }) => <Card key={id}><img src={mediaImageUrl(id, slug)} alt="تصویر جشن" loading="lazy"
      style={{ maxWidth: '100%', maxHeight: '20rem', objectFit: 'contain' }} /></Card>)}
    {cursor && <Link href={`${base}/media`}>ابتدای فهرست</Link>}
    {page?.nextCursor && <Link href={`${base}/media?cursor=${encodeURIComponent(page.nextCursor)}`}>صفحهٔ بعد</Link>}
  </main>;
}
