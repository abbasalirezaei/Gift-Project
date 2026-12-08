import type { Metadata } from 'next';
import { Brand } from '../components';
import { giftApi, type Celebration } from '../data';
import { CelebrationView } from '../celebrations/celebration-view';
import { RecipientMediaProvider } from '../media/recipient-media';
import { ReceiveEnvelope, RetryReceive } from './receive-envelope';
import { MemoryGallery, type MemoryPage } from './memory-gallery';
import { RecipientThanks } from './recipient-thanks';
import styles from './receive.module.css';

export const metadata: Metadata = {
  title: 'دریافت هدیه | هم‌هدیه',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

type Delivery = {
  status: 'SCHEDULED' | 'SENT';
  scheduledFor: string;
};
type RecipientContent = Celebration & { selectedGift: { title: string; description: string | null } | null; thanks: string | null };

export default async function ReceivePage({ searchParams }: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const valid = typeof token === 'string' && /^[\w-]{43}$/.test(token);
  const response = valid ? await giftApi(`recipient/${encodeURIComponent(token)}`, { redirect: 'error' }).catch(() => null) : null;
  const delivery: Delivery | null = response?.ok ? await response.json().catch(() => null) : null;
  const scheduledFor = delivery ? Date.parse(delivery.scheduledFor) : NaN;
  if (valid && delivery && Number.isFinite(scheduledFor) && (delivery.status === 'SCHEDULED' || delivery.status === 'SENT')) {
    const endpoint = `recipient/${encodeURIComponent(token)}`;
    const ready = delivery.status === 'SENT';
    const [contentResponse, galleryResponse] = ready ? await Promise.all([
      giftApi(`${endpoint}/content`, { redirect: 'error' }).catch(() => null),
      giftApi(`${endpoint}/gallery`, { redirect: 'error' }).catch(() => null),
    ]) : [null, null];
    const content: RecipientContent | null = contentResponse?.ok ? await contentResponse.json().catch(() => null) : null;
    async function loadMore(cursor: string) {
      'use server';
      const response = await giftApi(`${endpoint}/messages?cursor=${encodeURIComponent(cursor)}`, { redirect: 'error' }).catch(() => null);
      return response?.ok ? response.json() : null;
    }
    async function loadGallery(cursor?: string): Promise<MemoryPage | null> {
      'use server';
      const query = cursor ? `?after=${encodeURIComponent(cursor)}` : '';
      const response = await giftApi(`${endpoint}/gallery${query}`, { redirect: 'error' }).catch(() => null);
      return response?.ok ? response.json() : null;
    }
    async function sendThanks(text: string) {
      'use server';
      const response = await giftApi(`${endpoint}/thanks`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }), redirect: 'error',
      }).catch(() => null);
      if (response?.ok) return await response.json() as { text: string };
      return { error: response?.status === 409 ? 'پیام تشکر قبلاً ثبت شده است.' : 'ثبت پیام تشکر انجام نشد.' };
    }
    return <ReceiveEnvelope ready={ready} scheduledFor={scheduledFor} serverTime={Date.now()}>
      {ready && (content ? <RecipientMediaProvider token={token}>
        <CelebrationView celebration={content} loadMore={loadMore} embedded>
          {content.selectedGift && <section aria-label="هدیهٔ نهایی">
            <h2>هدیهٔ نهایی</h2><p dir="auto">{content.selectedGift.title}</p>
            {content.selectedGift.description && <p dir="auto">{content.selectedGift.description}</p>}
          </section>}
          <MemoryGallery initial={galleryResponse?.ok ? await galleryResponse.json().catch(() => null) : null} load={loadGallery} />
          <RecipientThanks thanks={content.thanks ?? null} send={sendThanks} />
        </CelebrationView>
      </RecipientMediaProvider> : <div className={styles.fallback}><p role="alert">بارگیری محتوای هدیه ممکن نشد.</p><RetryReceive /></div>)}
    </ReceiveEnvelope>;
  }

  const absent = !valid || response?.status === 404;
  return (
    <main className={styles.page}>
      <div className={styles.fallback}>
        <Brand />
        <h1>{absent ? 'این پیوند در دسترس نیست' : 'بررسی وضعیت هدیه انجام نشد'}</h1>
        {absent ? <p>از فرستنده بخواهید پیوند دریافت را دوباره برایتان بفرستد.</p> : <RetryReceive />}
      </div>
    </main>
  );
}
