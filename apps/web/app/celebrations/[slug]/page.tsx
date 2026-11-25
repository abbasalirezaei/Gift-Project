import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi, type Celebration } from '../../data';
import { CelebrationView } from '../celebration-view';
import { MessageForm } from '../message-form';

export const dynamic = 'force-dynamic';

export default async function CelebrationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const response = await giftApi('celebrations/' + encodeURIComponent(slug)).catch(() => null);
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main><Link href="/">جشن‌های عمومی</Link><p role="status">دسترسی به جشن موقتاً برقرار نیست.</p></main>;
  const celebration: Celebration & { acceptsMessages: boolean; requiresGuestEmail: boolean } = await response.json();
  return <CelebrationView celebration={celebration}>
    {celebration.acceptsMessages && <MessageForm slug={slug} requireEmail={celebration.requiresGuestEmail} />}
  </CelebrationView>;
}
