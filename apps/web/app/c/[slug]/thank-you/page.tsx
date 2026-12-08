import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';

export default async function ThankYouPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ kind?: string }>;
}) {
  const { slug } = await params;
  const { kind } = await searchParams;
  const path = `/c/${encodeURIComponent(slug)}`;
  const headers = await sessionHeaders();
  const [response, note] = await Promise.all([
    giftApi(`celebrations/by-slug/${encodeURIComponent(slug)}`).catch(() => null),
    giftApi(`celebrations/${encodeURIComponent(slug)}/thanks`, { headers: headers ?? undefined }).catch(() => null),
  ]);
  const thanks: { text?: string | null } | null = note?.ok ? await note.json() : null;
  if (response?.status === 404 && !thanks?.text) notFound();
  return <main className="celebration-page">
    <h1>ممنون که همراه جشن بودید</h1>
    <p>{kind === 'signature' ? 'امضای شما ثبت شد.' : kind === 'message' ? 'پیام تبریک شما ثبت شد.' : 'از همراهی شما متشکریم.'}</p>
    {thanks?.text && <section><h2>پیام تشکر دریافت‌کننده</h2><p dir="auto">{thanks.text}</p></section>}
    {response?.ok && <nav className="celebration-nav" aria-label="ناوبری جشن">
      <Link href={path}>بازگشت به جشن</Link>
      <Link href={`${path}/wall`}>دیوار پیام‌ها</Link>
    </nav>}
  </main>;
}
