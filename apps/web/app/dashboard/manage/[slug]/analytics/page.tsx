import { translator } from '../../../../account/language';
import { formatCreationAmount } from '../../../../create/quote';
import { ManagementPage, managementRead, managementLocale } from '../management-page';


export default async function AnalyticsPage({ params }: { params: Promise<{ slug: string }> }) {
  const locale = await managementLocale();
  const t = translator(locale);
  const statusNames: Record<string, string> = {
    PENDING: t("در انتظار", "Pending"), CONFIRMED: t("تأییدشده", "Confirmed"), FAILED: t("ناموفق", "Failed"),
    CANCELLED: t("لغوشده", "Cancelled"), REFUNDED: t("مستردشده", "Refunded"), PARTIALLY_REFUNDED: t("استرداد جزئی", "Partially refunded"),
  };
  const number = new Intl.NumberFormat(locale);
  const { slug } = await params;
  const page = await managementRead<{ title: string; currency: string; participants: number;
    views?: { total: string; uniqueBrowsers: string };
    contributions: { type: string; status: string; count: number; amount: string | null }[];
    messages: { visibility: string; hidden: boolean; count: number }[] }>(slug, 'analytics');
  const total = page?.contributions.find(item => item.type === 'FINANCIAL' && item.status === 'CONFIRMED')?.amount ?? '0';
  return <ManagementPage current="analytics" locale={locale} slug={slug} title={t("آمار جشن", "Celebration analytics")}>
    {!page ? <p role="alert"> {t("بارگیری آمار انجام نشد.", "Could not load analytics.")} </p> : <>
      <p>{page.title}</p>
      <section className="manage-section">
        <h2> {t("بازدید صفحهٔ عمومی", "Public page views")} </h2>
        <dl className="manage-metrics manage-analytics-metrics">
          <div><dt> {t("کل بازدیدها", "Total views")} </dt><dd>{number.format(BigInt(page.views?.total ?? '0'))}</dd></div>
          <div><dt> {t("مرورگرهای یکتا", "Unique browsers")} </dt><dd>{number.format(BigInt(page.views?.uniqueBrowsers ?? '0'))}</dd></div>
        </dl>
        <p> {t("شمارش از زمان فعال‌شدن این قابلیت آغاز شده است. هر مرورگر با فضای ذخیره‌سازی جداگانه یک بازدیدکننده محسوب می‌شود.", "Counts start from when tracking was enabled. Each browser with separate storage counts as one visitor.")} </p>
      </section>
      <dl className="manage-metrics manage-analytics-metrics">
        <div><dt> {t("اعضای مدیریت", "Management team")} </dt><dd>{number.format(page.participants)}</dd></div>
        <div><dt> {t("مبلغ مشارکت‌های مالی تأییدشده", "Confirmed contribution amount")} </dt><dd>{formatCreationAmount(total, page.currency, locale)}</dd></div>
      </dl>
      <section className="manage-section">
        <h2> {t("مشارکت‌ها به تفکیک وضعیت", "Contributions by status")} </h2>
        {!page.contributions.length && <p> {t("مشارکتی ثبت نشده است.", "There are no contributions yet.")} </p>}
        <ul>{page.contributions.map(row => <li key={`${row.type}-${row.status}`}>
          {row.type === 'FINANCIAL' ? t("مالی", "Financial") : t("فقط پیام", "Message only")} · {statusNames[row.status] ?? row.status} · {number.format(row.count)}
        </li>)}</ul>
      </section>
      <section className="manage-section">
        <h2> {t("پیام‌ها به تفکیک نمایش", "Messages by visibility")} </h2>
        {!page.messages.length && <p> {t("پیامی برای نمایش وجود ندارد.", "There are no messages to show.")} </p>}
        <ul>{page.messages.map(row => <li key={`${row.visibility}-${row.hidden}`}>
          {row.visibility === 'PUBLIC' ? t("عمومی", "Public") : t("خصوصی برای میزبان", "Private to the host")}{row.hidden && t(" · پنهان توسط میزبان", " · Hidden by the host")} · {number.format(row.count)}
        </li>)}</ul>
      </section>
    </>}
  </ManagementPage>;
}
