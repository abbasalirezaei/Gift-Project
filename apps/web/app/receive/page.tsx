import type { Metadata } from 'next';
import { Brand } from '../components';
import { giftApi, type Celebration } from '../data';
import { CelebrationView } from '../celebrations/celebration-view';
import { RecipientMediaProvider } from '../media/recipient-media';
import { ReceiveEnvelope, RetryReceive } from './receive-envelope';
import { MemoryGallery, type MemoryPage } from './memory-gallery';
import { RecipientThanks } from './recipient-thanks';
import { browserLanguage } from '../interface-language';
import { InterfaceLanguageProvider } from '../interface-language-context';
import { translator } from '../account/language';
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
  const locale = await browserLanguage();
  const t = translator(locale);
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
      const translate = translator(locale);
      return { error: response?.status === 409 ? translate('پیام تشکر قبلاً ثبت شده است.', 'A thank-you message has already been saved.')
        : translate('ثبت پیام تشکر انجام نشد.', 'Could not save your thank-you message.') };
    }
    return <InterfaceLanguageProvider locale={locale}><ReceiveEnvelope ready={ready} scheduledFor={scheduledFor} serverTime={Date.now()}>
      {ready && (content ? <RecipientMediaProvider token={token}>
        <CelebrationView celebration={content} loadMore={loadMore} embedded locale={locale}>
          {content.selectedGift && <section aria-label={t('هدیهٔ نهایی', 'Final gift')}>
            <h2>{t('هدیهٔ نهایی', 'Final gift')}</h2><p dir="auto">{content.selectedGift.title}</p>
            {content.selectedGift.description && <p dir="auto">{content.selectedGift.description}</p>}
          </section>}
          <MemoryGallery initial={galleryResponse?.ok ? await galleryResponse.json().catch(() => null) : null} load={loadGallery} />
          <RecipientThanks thanks={content.thanks ?? null} send={sendThanks} />
        </CelebrationView>
      </RecipientMediaProvider> : <div className={styles.fallback}><p role="alert">{t('بارگیری محتوای هدیه ممکن نشد.', 'Could not load the gift.')}</p><RetryReceive /></div>)}
    </ReceiveEnvelope></InterfaceLanguageProvider>;
  }

  const absent = !valid || response?.status === 404;
  return (
    <InterfaceLanguageProvider locale={locale}><main className={styles.page} lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
      <div className={styles.fallback}>
        <Brand />
        <h1>{absent ? t('این پیوند در دسترس نیست', 'This link is unavailable') : t('بررسی وضعیت هدیه انجام نشد', 'Could not check the gift status')}</h1>
        {absent ? <p>{t('از فرستنده بخواهید پیوند دریافت را دوباره برایتان بفرستد.', 'Ask the sender for a new gift link.')}</p> : <RetryReceive />}
      </div>
    </main></InterfaceLanguageProvider>
  );
}
