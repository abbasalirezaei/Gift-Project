import { formatCreationAmount } from '../../../../create/quote';
import { ManagementPage, managementRead } from '../management-page';

const statusNames: Record<string, string> = {
  PENDING: 'در انتظار', CONFIRMED: 'تأییدشده', FAILED: 'ناموفق',
  CANCELLED: 'لغوشده', REFUNDED: 'مستردشده', PARTIALLY_REFUNDED: 'استرداد جزئی',
};
const number = new Intl.NumberFormat('fa-IR');

export default async function AnalyticsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await managementRead<{ title: string; currency: string; participants: number;
    views?: { total: string; uniqueBrowsers: string };
    contributions: { type: string; status: string; count: number; amount: string | null }[];
    messages: { visibility: string; hidden: boolean; count: number }[] }>(slug, 'analytics');
  const total = page?.contributions.find(item => item.type === 'FINANCIAL' && item.status === 'CONFIRMED')?.amount ?? '0';
  return <ManagementPage slug={slug} title="آمار جشن">
    {!page ? <p role="alert">بارگیری آمار انجام نشد.</p> : <>
      <p>{page.title}</p>
      <section className="manage-section">
        <h2>بازدید صفحهٔ عمومی</h2>
        <dl className="manage-stats">
          <div><dt>کل بازدیدها</dt><dd>{number.format(BigInt(page.views?.total ?? '0'))}</dd></div>
          <div><dt>مرورگرهای یکتا</dt><dd>{number.format(BigInt(page.views?.uniqueBrowsers ?? '0'))}</dd></div>
        </dl>
        <p>شمارش از زمان فعال‌شدن این قابلیت آغاز شده است. هر مرورگر با فضای ذخیره‌سازی جداگانه یک بازدیدکننده محسوب می‌شود.</p>
      </section>
      <dl className="manage-stats">
        <div><dt>اعضای مدیریت</dt><dd>{number.format(page.participants)}</dd></div>
        <div><dt>مبلغ مشارکت‌های مالی تأییدشده</dt><dd>{formatCreationAmount(total, page.currency)}</dd></div>
      </dl>
      <section className="manage-section">
        <h2>مشارکت‌ها به تفکیک وضعیت</h2>
        {!page.contributions.length && <p>مشارکتی ثبت نشده است.</p>}
        <ul>{page.contributions.map(row => <li key={`${row.type}-${row.status}`}>
          {row.type === 'FINANCIAL' ? 'مالی' : 'فقط پیام'} · {statusNames[row.status] ?? row.status} · {number.format(row.count)}
        </li>)}</ul>
      </section>
      <section className="manage-section">
        <h2>پیام‌ها به تفکیک نمایش</h2>
        {!page.messages.length && <p>پیامی برای نمایش وجود ندارد.</p>}
        <ul>{page.messages.map(row => <li key={`${row.visibility}-${row.hidden}`}>
          {row.visibility === 'PUBLIC' ? 'عمومی' : 'خصوصی برای میزبان'}{row.hidden && ' · پنهان توسط میزبان'} · {number.format(row.count)}
        </li>)}</ul>
      </section>
    </>}
  </ManagementPage>;
}
