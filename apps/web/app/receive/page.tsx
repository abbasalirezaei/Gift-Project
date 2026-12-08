import type { Metadata } from 'next';
import { Brand } from '../components';
import { giftApi } from '../data';
import { ReceiveEnvelope, RetryReceive } from './receive-envelope';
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

export default async function ReceivePage({ searchParams }: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const valid = typeof token === 'string' && /^[\w-]{43}$/.test(token);
  const response = valid ? await giftApi(`recipient/${encodeURIComponent(token)}`, { redirect: 'error' }).catch(() => null) : null;
  const delivery: Delivery | null = response?.ok ? await response.json().catch(() => null) : null;
  const scheduledFor = delivery ? Date.parse(delivery.scheduledFor) : NaN;
  if (delivery && Number.isFinite(scheduledFor) && (delivery.status === 'SCHEDULED' || delivery.status === 'SENT')) {
    return <ReceiveEnvelope ready={delivery.status === 'SENT'} scheduledFor={scheduledFor} serverTime={Date.now()} />;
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
