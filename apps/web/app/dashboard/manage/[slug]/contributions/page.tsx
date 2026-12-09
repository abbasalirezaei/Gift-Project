import { ManagementNotice, ManagementPagination } from '../management-records';
import { translator } from '../../../../account/language';
import Link from 'next/link';
import { formatCreationAmount } from '../../../../create/quote';
import { ManagementPage, managementRead, managementLocale, managementDate } from '../management-page';

export async function generateMetadata() {
  return { title: translator(await managementLocale())('مشارکت‌های جشن | هم‌هدیه', 'Celebration contributions | Hamhediyeh'), robots: { index: false } };
}

export default async function ContributionsPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ cursor?: string; type?: string; status?: string }>;
}) {
  const locale = await managementLocale();
  const t = translator(locale);
  const types = { FINANCIAL: t("مالی", "Financial"), MESSAGE_ONLY: t("فقط پیام", "Message only") };
  const statuses = { PENDING: t("در انتظار", "Pending"), CONFIRMED: t("تأییدشده", "Confirmed"), FAILED: t("ناموفق", "Failed"),
    CANCELLED: t("لغوشده", "Cancelled"), REFUNDED: t("مستردشده", "Refunded"), PARTIALLY_REFUNDED: t("استرداد جزئی", "Partially refunded") };
  type Item = { id: string; author: string; amount: string | null; createdAt: string; status: keyof typeof statuses; type: keyof typeof types };
  const localDate = managementDate(locale);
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
  return <ManagementPage current="contributions" locale={locale} slug={slug} title={t("مشارکت‌های جشن", "Celebration contributions")}>
    <form className="dashboard-form manage-filter" action={path}>
      <label> {t("نوع مشارکت", "Contribution type")} <select name="type" defaultValue={type}><option value=""> {t("همه", "All")} </option>
        {Object.entries(types).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label> {t("وضعیت", "Status")} <select name="status" defaultValue={status}><option value=""> {t("همه", "All")} </option>
        {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <button className="button button-primary"> {t("نمایش مشارکت‌ها", "Show contributions")} </button>
    </form>
    {!page ? <p role="alert"> {t("بارگیری مشارکت‌ها انجام نشد.", "Could not load contributions.")} <Link href={path}> {t("ابتدای فهرست", "First page")} </Link></p> : <>
      {!page.items.length && <ManagementNotice> {t("مشارکتی با این فیلتر یافت نشد.", "No contributions match these filters.")} </ManagementNotice>}
      <ul className="manage-record-list">{page.items.map(item => <li key={item.id}>
        <bdi>{item.author}</bdi> · {types[item.type]} · {statuses[item.status]}
        {item.amount !== null && <> · {formatCreationAmount(item.amount, page.currency, locale)}</>}
        {' · '}<time dateTime={item.createdAt}>{localDate.format(new Date(item.createdAt))}</time>
      </li>)}</ul>
      <ManagementPagination locale={locale} next={page.nextCursor ? `${path}?${filters}` : undefined} />
    </>}
  </ManagementPage>;
}
