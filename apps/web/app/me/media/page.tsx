import Link from 'next/link';
import { redirect } from 'next/navigation';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { Card } from '../../ui';
import { LibraryUpload } from './library-upload';
import { mediaImageUrl } from '../../media/urls';

export default async function MediaLibraryPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const { cursor } = await searchParams;
  const query = typeof cursor === 'string' ? `?cursor=${encodeURIComponent(cursor)}` : '';
  const response = await giftApi(`media${query}`, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  const page = response?.ok ? await response.json() as { items: { id: string; originalName: string | null; createdAt: string }[]; nextCursor: string | null } : null;
  const date = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  return <main className="celebration-page">
    <nav className="celebration-nav" aria-label="ناوبری رسانه"><Link href="/account">حساب کاربری</Link></nav>
    <h1>رسانه‌های من</h1>
    <LibraryUpload />
    {!page ? <p role="status">فهرست رسانه‌ها در دسترس نیست. <Link href="/me/media">ابتدای فهرست</Link></p> : <>
      {page.items.length === 0 && <p>تصویری برای نمایش وجود ندارد.</p>}
      {page.items.map(item => <Card key={item.id}>
        <img src={mediaImageUrl(item.id)} alt={item.originalName || 'تصویر'} loading="lazy" referrerPolicy="no-referrer" style={{ maxWidth: '100%', maxHeight: '12rem', objectFit: 'contain' }} />
        <p><bdi>{item.originalName || 'تصویر'}</bdi></p>
        <time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
      </Card>)}
      {cursor && <Link href="/me/media">ابتدای فهرست</Link>}
      {page.nextCursor && <Link href={`/me/media?cursor=${encodeURIComponent(page.nextCursor)}`}>صفحهٔ بعد</Link>}
    </>}
  </main>;
}
