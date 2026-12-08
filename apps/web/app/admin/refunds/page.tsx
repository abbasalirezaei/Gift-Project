import { browserLanguage, interfaceLanguage } from '../../interface-language';
import { translator } from '../../account/language';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../../data';
import { RefundDetails, refundId, type RefundList } from '../../refunds';
import styles from '../../refunds.module.css';
import { sessionHeaders } from '../../session';
import { DecisionControls } from './decision-controls';
import '../style.css';

export async function generateMetadata() {
  const headers = await sessionHeaders();
  const t = translator(headers ? await interfaceLanguage(headers) : await browserLanguage());
  return { title: t("رسیدگی به بازپرداخت‌ها | هم‌هدیه", "Review refunds | Hamhediyeh"), robots: { index: false, follow: false } };
}

export default async function AdminRefunds({ searchParams }: {
  searchParams: Promise<{ after?: string; result?: string }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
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

  return <main className="admin-page" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <Link href="/admin"> {t("بازگشت به مدیریت سایت", "Back to site administration")} </Link>
    <h1> {t("رسیدگی به بازپرداخت‌ها", "Review refunds")} </h1>
    <p className={styles.note}> {t("رسیدگی در محیط آزمایشی انجام می‌شود و پولی جابه‌جا نمی‌شود.", "Refund decisions run in test mode without moving money.")} </p>
    {query.result === 'saved' && <p role="status"> {t("تصمیم ثبت شد.", "Decision saved.")} </p>}
    {query.result === 'conflict' && <p role="alert"> {t("وضعیت درخواست تغییر کرده است. وضعیت فعلی را بررسی کنید.", "The request status has changed. Check its current status.")} </p>}
    {query.result === 'invalid' && <p role="alert"> {t("تصمیم را انتخاب و تأیید کنید.", "Select and confirm your decision.")} </p>}
    {query.result === 'error' && <p role="alert"> {t("ثبت تصمیم تأیید نشد. دوباره تلاش کنید.", "Could not confirm the decision was saved. Try again.")} </p>}
    <section aria-labelledby="refund-queue">
      <h2 id="refund-queue"> {t("درخواست‌ها", "Requests")} </h2>
      {!data ? <p role="alert"> {t("دریافت درخواست‌ها موقتاً ممکن نیست.", "Could not load requests at this time.")} </p> :
        !data.items.length ? <p> {t("در این صفحه درخواستی برای نمایش وجود ندارد.", "There are no requests on this page.")} </p> :
        <ul className="admin-list">{data.items.map(item => <li key={item.id}>
          <RefundDetails item={item} admin locale={locale} />
          {item.status === 'REQUESTED' && <form action={decide.bind(null, item.id)} className={styles.adminForm}>
            <DecisionControls locale={locale} />
          </form>}
        </li>)}</ul>}
    </section>
    {(after || data?.nextCursor) && <nav aria-label={t("صفحه‌های درخواست بازپرداخت", "Refund request pages")}>
      {after && <Link href={path}> {t("صفحهٔ اول", "First page")} </Link>}
      {data?.nextCursor && <Link href={`${path}?after=${encodeURIComponent(data.nextCursor)}`}> {t("درخواست‌های بعدی", "Next requests")} </Link>}
    </nav>}
  </main>;
}
