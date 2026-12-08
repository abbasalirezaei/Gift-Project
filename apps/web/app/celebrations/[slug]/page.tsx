import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi, type Celebration } from '../../data';
import { CelebrationView } from '../celebration-view';
import { MessageForm } from '../message-form';
import { hasActiveSession } from '../../session';
import { CelebrationPageView } from '../page-view';

export const dynamic = 'force-dynamic';

export default async function CelebrationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const response = await giftApi('celebrations/' + encodeURIComponent(slug)).catch(() => null);
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main><Link href="/">جشن‌های عمومی</Link><p role="status">دسترسی به جشن موقتاً برقرار نیست.</p></main>;
  const celebration: Celebration & { acceptsMessages: boolean; requiresGuestEmail: boolean; memberMessages: boolean;
    allowsAnonymous: boolean; allowsPrivate: boolean } = await response.json();
  const active = await hasActiveSession();
  const canSend = celebration.acceptsMessages || (celebration.memberMessages && active);
  async function loadMore(cursor: string) {
    'use server';
    const response = await giftApi(`celebrations/${encodeURIComponent(slug)}/messages?cursor=${encodeURIComponent(cursor)}`).catch(() => null);
    return response?.ok ? response.json() : null;
  }
  return <CelebrationView celebration={celebration} loadMore={loadMore}>
    <CelebrationPageView key={slug} slug={slug} />
    <Link href={`/c/${encodeURIComponent(slug)}/wall`}>دیوار پیام‌ها</Link>
    {' · '}<Link href={`/c/${encodeURIComponent(slug)}/media`}>رسانه‌های جشن</Link>
    <nav aria-label="مشارکت در جشن" className="celebration-nav">
      {canSend && <Link href={`/c/${encodeURIComponent(slug)}/message`}>نوشتن پیام</Link>}
      {canSend && celebration.displayMode !== 'BOARD' && <Link href={`/c/${encodeURIComponent(slug)}/sign`}>امضای کارت</Link>}
      <Link href={`/c/${encodeURIComponent(slug)}/gift/suggest`}>پیشنهاد هدیه</Link>
      <Link href={`/c/${encodeURIComponent(slug)}/vote`}>رأی‌گیری هدیه</Link>
      {celebration.gifts && <Link href={`/c/${encodeURIComponent(slug)}/contribute`}>مشارکت مالی</Link>}
    </nav>
    {canSend && <MessageForm slug={slug} requireEmail={celebration.requiresGuestEmail} canAttach={active}
      allowsAnonymous={celebration.allowsAnonymous} allowsPrivate={celebration.allowsPrivate} />}
    {!canSend && celebration.memberMessages && <Link href="/login">برای ثبت پیام وارد حساب شوید</Link>}
  </CelebrationView>;
}
