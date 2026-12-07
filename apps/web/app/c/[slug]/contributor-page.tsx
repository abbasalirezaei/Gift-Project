import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi, type Celebration } from '../../data';
import { MessageForm } from '../../celebrations/message-form';
import { hasActiveSession } from '../../session';

export async function ContributorPage({ slug, signature = false }: { slug: string; signature?: boolean }) {
  const encoded = encodeURIComponent(slug);
  const response = await giftApi(`celebrations/by-slug/${encoded}`).catch(() => null);
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main className="celebration-page"><p role="status">دسترسی به جشن موقتاً برقرار نیست.</p></main>;
  const celebration = await response.json() as Celebration & {
    acceptsMessages: boolean; memberMessages: boolean; requiresGuestEmail: boolean;
    allowsAnonymous: boolean; allowsPrivate: boolean;
  };
  if (signature && celebration.displayMode === 'BOARD') notFound();
  const active = await hasActiveSession();
  const canSend = celebration.acceptsMessages || (celebration.memberMessages && active);
  return <main className="celebration-page">
    <nav className="celebration-nav" aria-label="ناوبری جشن"><Link href={`/c/${encoded}`}>بازگشت به جشن</Link></nav>
    <h1>{celebration.title}</h1>
    {canSend ? <MessageForm slug={slug} signature={signature} requireEmail={celebration.requiresGuestEmail} canAttach={active}
      allowsAnonymous={celebration.allowsAnonymous} allowsPrivate={celebration.allowsPrivate} />
      : celebration.memberMessages ? <Link href="/login">برای مشارکت وارد حساب شوید</Link>
      : <p role="status">ثبت پیام و امضا برای این جشن بسته است.</p>}
  </main>;
}
