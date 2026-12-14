import { browserLanguage, interfaceLanguage } from '../../interface-language';
import { translator } from '../../account/language';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../../data';
import { RefundDetails, refundId, refundStatusLabel, type RefundList } from '../../refunds';
import { formatGiftAmount } from '../../create/quote';
import { AdminBadge, AdminDataTable, AdminReviewLayout, AdminSummary } from '../data-table';
import styles from '../../refunds.module.css';
import { sessionHeaders } from '../../session';
import { DecisionControls } from './decision-controls';
import { AdminShell } from '../admin-shell';
import '../style.css';

export async function generateMetadata() {
  const headers = await sessionHeaders();
  const t = translator(headers ? await interfaceLanguage(headers) : await browserLanguage());
  return { title: t("رسیدگی به بازپرداخت‌ها | هم‌هدیه", "Review refunds | Hamhediyeh"), robots: { index: false, follow: false } };
}

export default async function AdminRefunds({ searchParams }: {
  searchParams: Promise<{ after?: string; result?: string; selected?: string; status?: string; q?: string }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const after = refundId(query.after);
  const path = '/admin/refunds';
  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 120) : '';
  const statuses = ['REQUESTED', 'APPROVED', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED'] as const;
  const status = statuses.find(value => value === query.status);
  const filters = new URLSearchParams({ ...(search ? { q: search } : {}), ...(status ? { status } : {}) }).toString();
  const response = await giftApi('admin/refunds?' + new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(filters)), ...(after ? { after } : {}) }), { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403 || response?.status === 404) notFound();
  const data: (RefundList & { counts?: Record<string, number> }) | null = response?.ok ? await response.json() : null;

  const selected = data?.items.find(item => item.id === query.selected) ?? data?.items[0];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });

  async function decide(id: string, fields: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const params = new URLSearchParams(filters);
    if (after) params.set('after', after);
    params.set('selected', id);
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

  return <AdminShell locale={locale} current="refunds" title={t("رسیدگی به بازپرداخت‌ها", "Review refunds")}>
    <p className={styles.note}> {t("رسیدگی در محیط آزمایشی انجام می‌شود و پولی جابه‌جا نمی‌شود.", "Refund decisions run in test mode without moving money.")} </p>
    {query.result === 'saved' && <p role="status"> {t("تصمیم ثبت شد.", "Decision saved.")} </p>}
    {query.result === 'conflict' && <p role="alert"> {t("وضعیت درخواست تغییر کرده است. وضعیت فعلی را بررسی کنید.", "The request status has changed. Check its current status.")} </p>}
    {query.result === 'invalid' && <p role="alert"> {t("تصمیم را انتخاب و تأیید کنید.", "Select and confirm your decision.")} </p>}
    {query.result === 'error' && <p role="alert"> {t("ثبت تصمیم تأیید نشد. دوباره تلاش کنید.", "Could not confirm the decision was saved. Try again.")} </p>}
    {data?.counts && <AdminSummary icons={['clock','check','permissions']} locale={locale} items={[
      { label: t('در انتظار بررسی', 'Awaiting review'), value: data.counts.REQUESTED ?? 0 },
      { label: t('بازپرداخت‌شده', 'Refunded'), value: data.counts.SUCCEEDED ?? 0 },
      { label: t('ردشده', 'Rejected'), value: data.counts.CANCELLED ?? 0 },
    ]} />}
    <section className="admin-section" aria-labelledby="refund-queue">
      <h2 id="refund-queue"> {t("درخواست‌ها", "Requests")} </h2>
      <form className="admin-filters" action={path} role="search">
        <label>{t('جست‌وجوی درخواست', 'Search requests')} <input type="search" name="q" maxLength={120} defaultValue={search} /></label>
        <label>{t('وضعیت', 'Status')} <select name="status" defaultValue={status ?? ''}>
          <option value="">{t('همهٔ وضعیت‌ها', 'All statuses')}</option>
          {statuses.map(value => <option key={value} value={value}>{refundStatusLabel(value, locale)}</option>)}
        </select></label>
        <button className="primary">{t('اعمال فیلتر', 'Apply filters')}</button>
      </form>
      {!data ? <p role="alert"> {t("دریافت درخواست‌ها موقتاً ممکن نیست.", "Could not load requests at this time.")} </p> :
        !data.items.length ? <p> {t("در این صفحه درخواستی برای نمایش وجود ندارد.", "There are no requests on this page.")} </p> :
        <AdminReviewLayout detailTitle={t('جزئیات درخواست بازپرداخت', 'Refund request details')} queue={
          <AdminDataTable columns={[t('جشن', 'Celebration'), t('مبلغ', 'Amount'), t('تاریخ درخواست', 'Requested'), t('وضعیت', 'Status'), t('مشاهده', 'View')]}>
            {data.items.map(item => <tr key={item.id} data-selected={selected?.id === item.id}>
              <th scope="row"><bdi>{item.celebrationTitle}</bdi></th>
              <td><bdi>{formatGiftAmount(item.amount, item.currency, locale)}</bdi></td>
              <td><time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time></td>
              <td><AdminBadge tone={item.status === 'SUCCEEDED' ? 'success' : item.status === 'CANCELLED' || item.status === 'FAILED' ? 'danger' : 'warning'}>
                {refundStatusLabel(item.status, locale)}
              </AdminBadge></td>
              <td><Link className="admin-row-link" aria-current={selected?.id === item.id ? 'true' : undefined}
                href={path + '?' + new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(filters)), ...(after ? { after } : {}), selected: item.id })}>
                {t('جزئیات', 'Details')}
              </Link></td>
            </tr>)}
          </AdminDataTable>
        } detail={selected && <>
          <RefundDetails item={selected} admin locale={locale} />
          {selected.status === 'REQUESTED' && <form action={decide.bind(null, selected.id)} className={styles.adminForm}>
            <DecisionControls locale={locale} />
          </form>}
        </>} />}
    </section>
    {(after || data?.nextCursor) && <nav aria-label={t("صفحه‌های درخواست بازپرداخت", "Refund request pages")}>
      {after && <Link href={path + (filters ? "?" + filters : "")}> {t("صفحهٔ اول", "First page")} </Link>}
      {data?.nextCursor && <Link href={`${path}?after=${encodeURIComponent(data.nextCursor)}${filters ? "&" + filters : ""}`}> {t("درخواست‌های بعدی", "Next requests")} </Link>}
    </nav>}
  </AdminShell>;
}
