import Link from 'next/link';
import { formatCreationAmount } from '../../../../create/quote';
import { localDate, ManagementPage, managementRead } from '../management-page';

const types = { FINANCIAL: 'مالی', MESSAGE_ONLY: 'فقط پیام' };
const statuses = { PENDING: 'در انتظار', CONFIRMED: 'تأییدشده', FAILED: 'ناموفق',
  CANCELLED: 'لغوشده', REFUNDED: 'مستردشده', PARTIALLY_REFUNDED: 'استرداد جزئی' };
type Item = { id: string; author: string; amount: string | null; createdAt: string; status: keyof typeof statuses; type: keyof typeof types };
export const metadata = { title: 'مشارکت‌های جشن | هم‌هدیه', robots: { index: false } };

export default async function ContributionsPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ cursor?: string; type?: string; status?: string }>;
}) {
  const { slug } = await params;
  const { cursor, type, status } = await searchParams;
  const filters = new URLSearchParams();
  if (typeof type === 'string' && Object.hasOwn(types, type)) filters.set('type', type);
  if (typeof status === 'string' && Object.hasOwn(statuses, status)) filters.set('status', status);
  const query = new URLSearchParams(filters);
  if (typeof cursor === 'string') query.set('cursor', cursor);
  const path = `/dashboard/manage/${encodeURIComponent(slug)}/contributions`;
  const page = await managementRead<{ title: string; currency: string; items: Item[]; nextCursor: string | null }>(slug, `contributions?${query}`);
  if (page?.nextCursor) filters.set('cursor', page.nextCursor);
  return <ManagementPage slug={slug} title="مشارکت‌های جشن">
    <form className="dashboard-form" action={path}>
      <label>نوع مشارکت<select name="type" defaultValue={type}><option value="">همه</option>
        {Object.entries(types).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>وضعیت<select name="status" defaultValue={status}><option value="">همه</option>
        {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <button className="button">نمایش مشارکت‌ها</button>
    </form>
    {!page ? <p role="alert">بارگیری مشارکت‌ها انجام نشد. <Link href={path}>ابتدای فهرست</Link></p> : <>
      {!page.items.length && <p>مشارکتی با این فیلتر یافت نشد.</p>}
      <ul className="dashboard-list">{page.items.map(item => <li key={item.id}>
        <bdi>{item.author}</bdi> · {types[item.type]} · {statuses[item.status]}
        {item.amount !== null && <> · {formatCreationAmount(item.amount, page.currency)}</>}
        {' · '}<time dateTime={item.createdAt}>{localDate.format(new Date(item.createdAt))}</time>
      </li>)}</ul>
      {page.nextCursor && <Link href={`${path}?${filters}`}>صفحهٔ بعد</Link>}
    </>}
  </ManagementPage>;
}
