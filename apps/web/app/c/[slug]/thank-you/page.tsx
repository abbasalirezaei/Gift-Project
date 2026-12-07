import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi } from '../../../data';

export default async function ThankYouPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ kind?: string }>;
}) {
  const { slug } = await params;
  const { kind } = await searchParams;
  const path = `/c/${encodeURIComponent(slug)}`;
  const response = await giftApi(`celebrations/by-slug/${encodeURIComponent(slug)}`).catch(() => null);
  if (response?.status === 404) notFound();
  return <main className="celebration-page">
    <h1>ممنون که همراه جشن بودید</h1>
    <p>{kind === 'signature' ? 'امضای شما ثبت شد.' : kind === 'message' ? 'پیام تبریک شما ثبت شد.' : 'از همراهی شما متشکریم.'}</p>
    <nav className="celebration-nav" aria-label="ناوبری جشن">
      <Link href={path}>بازگشت به جشن</Link>
      <Link href={`${path}/wall`}>دیوار پیام‌ها</Link>
    </nav>
  </main>;
}
