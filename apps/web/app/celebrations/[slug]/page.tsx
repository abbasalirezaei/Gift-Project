import { translator } from '../../account/language';
import { browserLanguage } from '../../interface-language';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi, type Celebration } from '../../data';
import { CelebrationView } from '../celebration-view';
import { MessageForm } from '../message-form';
import { hasActiveSession } from '../../session';
import { CelebrationPageView } from '../page-view';

export const dynamic = 'force-dynamic';

export default async function CelebrationPage({ params }: { params: Promise<{ slug: string }> }) {
  const locale = await browserLanguage();
  const t = translator(locale);
  const { slug } = await params;
  const response = await giftApi('celebrations/' + encodeURIComponent(slug)).catch(() => null);
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main><Link href="/"> {t("جشن‌های عمومی", "Public celebrations")} </Link><p role="status"> {t("دسترسی به جشن موقتاً برقرار نیست.", "The celebration is temporarily unavailable.")} </p></main>;
  const celebration: Celebration & { acceptsMessages: boolean; requiresGuestEmail: boolean; memberMessages: boolean;
    allowsAnonymous: boolean; allowsPrivate: boolean } = await response.json();
  const active = await hasActiveSession();
  const canSend = celebration.acceptsMessages || (celebration.memberMessages && active);
  async function loadMore(cursor: string) {
    'use server';
    const response = await giftApi(`celebrations/${encodeURIComponent(slug)}/messages?cursor=${encodeURIComponent(cursor)}`).catch(() => null);
    return response?.ok ? response.json() : null;
  }
  return <CelebrationView celebration={celebration} loadMore={loadMore} locale={locale}>
    <CelebrationPageView key={slug} slug={slug} />
    <nav aria-label={t("مشارکت در جشن", "Take part in the celebration")} className="celebration-nav celebration-actions">
      {canSend && <Link className="button button-primary" href={`/c/${encodeURIComponent(slug)}/message`}> {t("نوشتن پیام", "Write a message")} </Link>}
      {canSend && celebration.displayMode !== 'BOARD' && <Link href={`/c/${encodeURIComponent(slug)}/sign`}> {t("امضای کارت", "Sign the card")} </Link>}
      <Link href={`/c/${encodeURIComponent(slug)}/gift/suggest`}> {t("پیشنهاد هدیه", "Suggest a gift")} </Link>
      <Link href={`/c/${encodeURIComponent(slug)}/vote`}> {t("رأی‌گیری هدیه", "Gift voting")} </Link>
      {celebration.gifts && <Link href={`/c/${encodeURIComponent(slug)}/contribute`}> {t("مشارکت مالی", "Contribute")} </Link>}
      <Link href={`/c/${encodeURIComponent(slug)}/wall`}> {t("دیوار پیام‌ها", "Message wall")} </Link>
      <Link href={`/c/${encodeURIComponent(slug)}/media`}> {t("رسانه‌های جشن", "Celebration media")} </Link>
    </nav>
    {canSend && <MessageForm locale={locale} slug={slug} requireEmail={celebration.requiresGuestEmail} canAttach={active}
      allowsAnonymous={celebration.allowsAnonymous} allowsPrivate={celebration.allowsPrivate} />}
    {!canSend && celebration.memberMessages && <Link href="/login"> {t("برای ثبت پیام وارد حساب شوید", "Sign in to post a message")} </Link>}
  </CelebrationView>;
}
