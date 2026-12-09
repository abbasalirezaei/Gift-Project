import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { formatGiftAmount } from '../../../../../create/quote';
import { giftApi } from '../../../../../data';
import { RefundDetails, refundId, type RefundList, type RefundPayment } from '../../../../../refunds';
import styles from '../../../../../refunds.module.css';
import { sessionHeaders } from '../../../../../session';
import { ManagementPage, managementRead } from '../../management-page';
import { RefundRequestForm } from './request-form';

type OrganizerRefunds = RefundList & { payment: RefundPayment | null; canRequest: boolean };
export const metadata = { title: 'بازپرداخت‌های جشن | هم‌هدیه', robots: { index: false } };

export default async function OrganizerRefundPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ payment?: string; after?: string; result?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const paymentId = refundId(query.payment);
  const after = refundId(query.after);
  const filters = new URLSearchParams();
  if (paymentId) filters.set('payment', paymentId);
  if (after) filters.set('after', after);
  const financePath = `/dashboard/manage/${encodeURIComponent(slug)}/finances`;
  const path = `${financePath}/refunds`;
  const data = await managementRead<OrganizerRefunds>(slug, `finances/refunds?${filters}`);
  const requestId = data?.canRequest && data.payment && BigInt(data.payment.available) > BigInt(0) ? randomUUID() : null;

  async function requestRefund(_previous: string, fields: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    if (!paymentId || !requestId) return 'پرداخت برای ثبت درخواست در دسترس نیست.';
    const raw = fields.get('amount');
    const amount = typeof raw === 'string' ? raw.trim().replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15)) : '';
    const reason = fields.get('reason');
    if (!/^[1-9]\d{0,17}$/.test(amount) || typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500) {
      return 'مبلغ و دلیل درخواست را بررسی کنید.';
    }
    const response = await giftApi(`owner/celebrations/${encodeURIComponent(slug)}/finances/refunds`, {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ paymentId, requestId, amount, reason: reason.trim() }),
    }).catch(() => null);
    if (response?.status === 401) redirect('/login');
    if (response?.status === 403 || response?.status === 404) notFound();
    if (response?.ok) redirect(`${path}?payment=${encodeURIComponent(paymentId)}&result=requested`);
    const payload = await response?.json().catch(() => null) as { message?: unknown } | null | undefined;
    return typeof payload?.message === 'string' ? payload.message : 'ثبت درخواست تأیید نشد. دوباره تلاش کنید.';
  }

  function pageLink(cursor?: string) {
    const next = new URLSearchParams();
    if (paymentId) next.set('payment', paymentId);
    if (cursor) next.set('after', cursor);
    return next.size ? `${path}?${next}` : path;
  }

  return <ManagementPage current="finances/refunds" slug={slug} title="بازپرداخت‌های جشن">
    <nav className="manage-links" aria-label="بازپرداخت‌های جشن">
      <Link href={financePath}>بازگشت به خلاصهٔ مالی</Link>
      {paymentId && <Link href={path}>همهٔ بازپرداخت‌ها</Link>}
    </nav>
    <p className={styles.note}>بازپرداخت‌ها آزمایشی‌اند و پولی جابه‌جا نمی‌شود.</p>
    {query.result === 'requested' && <p role="status">درخواست بازپرداخت ثبت شد.</p>}
    {!data ? <p role="alert">دریافت اطلاعات بازپرداخت ممکن نشد.</p> :
      <div className={data.payment && data.canRequest ? styles.workspace : undefined}>
        {data.payment && data.canRequest && <section className={`manage-section ${styles.panel}`}>
          <h2>درخواست بازپرداخت</h2>
          <p>مبلغ قابل بازپرداخت <strong><bdi>{formatGiftAmount(data.payment.available, data.payment.currency)}</bdi></strong></p>
          {requestId ? <RefundRequestForm key={requestId} action={requestRefund} /> : <p>مبلغ قابل بازپرداخت باقی نمانده است.</p>}
        </section>}
        <section className={`manage-section ${styles.panel}`}>
          <h2>درخواست‌ها</h2>
          {data.items.length ? <ul className={styles.list}>{data.items.map(item => <li key={item.id}><RefundDetails item={item} /></li>)}</ul> :
            <p>در این صفحه درخواستی برای نمایش وجود ندارد.</p>}
          {(after || data.nextCursor) && <nav className={`manage-links ${styles.pagination}`} aria-label="صفحه‌های درخواست بازپرداخت">
            {after && <Link href={pageLink()}>صفحهٔ اول</Link>}
            {data.nextCursor && <Link href={pageLink(data.nextCursor)}>درخواست‌های بعدی</Link>}
          </nav>}
        </section>
      </div>}
  </ManagementPage>;
}
