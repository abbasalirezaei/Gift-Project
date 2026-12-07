import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../../data';

export const metadata = { title: 'پیوند اشتراک جشن | هم‌هدیه', robots: { index: false }, referrer: 'no-referrer' as const };

export default async function ResolveShare({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) notFound();
  const response = await giftApi('share-links/validate', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }),
  }).catch(() => null);
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main className="celebration-page"><p role="status">بررسی پیوند موقتاً در دسترس نیست.</p></main>;
  const { slug } = await response.json() as { slug: string };
  redirect(`/celebrations/${encodeURIComponent(slug)}`);
}
