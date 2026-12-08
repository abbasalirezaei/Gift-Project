import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../../data';
import { RefundDetails, refundId, type RefundList } from '../../refunds';
import styles from '../../refunds.module.css';
import { sessionHeaders } from '../../session';
import { DecisionControls } from './decision-controls';
import '../style.css';

export const metadata = { title: 'رسیدگی به بازپرداخت‌ها | هم‌هدیه', robots: { index: false, follow: false } };

export default async function AdminRefunds({ searchParams }: {
  searchParams: Promise<{ after?: string; result?: string }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const query = await searchParams;
  const after = refundId(query.after);
  const path = '/admin/refunds';
  const response = await giftApi(`admin/refunds${after ? `?after=${encodeURIComponent(after)}` : ''}`, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403 || response?.status === 404) notFound();
  const data: RefundList | null = response?.ok ? await response.json() : null;

  async function decide(id: string, fields: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const params = new URLSearchParams();
    if (after) params.set('after', after);
    const action = fields.get('action');
    if (fields.get('confirmed') !== 'on' || (action !== 'approve' && action !== 'reject')) {
      params.set('result', 'invalid');
      redirect(`${path}?${params}`);
    }
    const response = await giftApi(`admin/refunds/${encodeURIComponent(id)}/decision`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
      body: JSON.stringify({ action, confirmed: true }),
    }).catch(() => null);
    if (response?.status === 401) redirect('/login');
    if (response?.status === 403) notFound();
    params.set('result', response?.ok ? 'saved' : response?.status === 409 ? 'conflict' : 'error');
    redirect(`${path}?${params}`);
  }

  return <main className="admin-page" dir="rtl">
    <Link href="/admin">بازگشت به مدیریت سایت</Link>
    <h1>رسیدگی به بازپرداخت‌ها</h1>
    <p className={styles.note}>رسیدگی در محیط آزمایشی انجام می‌شود و پولی جابه‌جا نمی‌شود.</p>
    {query.result === 'saved' && <p role="status">تصمیم ثبت شد.</p>}
    {query.result === 'conflict' && <p role="alert">وضعیت درخواست تغییر کرده است. وضعیت فعلی را بررسی کنید.</p>}
    {query.result === 'invalid' && <p role="alert">تصمیم را انتخاب و تأیید کنید.</p>}
    {query.result === 'error' && <p role="alert">ثبت تصمیم تأیید نشد. دوباره تلاش کنید.</p>}
    <section aria-labelledby="refund-queue">
      <h2 id="refund-queue">درخواست‌ها</h2>
      {!data ? <p role="alert">دریافت درخواست‌ها موقتاً ممکن نیست.</p> :
        !data.items.length ? <p>در این صفحه درخواستی برای نمایش وجود ندارد.</p> :
        <ul className="admin-list">{data.items.map(item => <li key={item.id}>
          <RefundDetails item={item} admin />
          {item.status === 'REQUESTED' && <form action={decide.bind(null, item.id)} className={styles.adminForm}>
            <DecisionControls />
          </form>}
        </li>)}</ul>}
    </section>
    {(after || data?.nextCursor) && <nav aria-label="صفحه‌های درخواست بازپرداخت">
      {after && <Link href={path}>صفحهٔ اول</Link>}
      {data?.nextCursor && <Link href={`${path}?after=${encodeURIComponent(data.nextCursor)}`}>درخواست‌های بعدی</Link>}
    </nav>}
  </main>;
}
