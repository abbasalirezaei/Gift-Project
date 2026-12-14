import Image from 'next/image';
import { templateArtwork } from '../celebrations/template-artwork';
import { AdminDataTable, AdminBadge } from './data-table';
import { translator } from '../account/language';
import { formatCreationAmount, formatGiftAmount } from '../create/quote';
import { changeCelebrationStatus, changePrice } from './actions';

export type CelebrationRow = { id: string; slug: string; title: string; status: string; archivedAt: string | null; suspendedAt: string | null; host?: string | null; cardTheme?: string;
  createdAt?: string; goalAmount?: string | null; collected?: string | null; currency?: string };
export type TransactionRow = { id: string; type: string; provider: string; createdAt: string; payment: {
  id: string; amount: string; currency: string; status: string; contribution: { celebration: { title: string } };
} };
export type PlanRow = { id: string; slug: string; name: string; price: string; currency: string; status: string; updatedAt: string };

export function Celebrations({ rows, page, locale, filters }: { rows: CelebrationRow[]; page: number; locale: string; filters: string }) {
  const t = translator(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  const states: Record<string, string> = {
    DRAFT: t('پیش‌نویس', 'Draft'), ACTIVE: t('منتشرشده', 'Published'), CLOSED: t('بسته', 'Closed'),
    PAUSED: t('متوقف', 'Paused'), SUSPENDED: t('تعلیق‌شده', 'Suspended'),
  };
  return <AdminDataTable columns={[t('جشن', 'Celebration'), t('میزبان', 'Host'), t('تاریخ ایجاد', 'Created'), t('جمع‌آوری هدیه', 'Funding'), t('وضعیت', 'Status'), t('عملیات', 'Actions')]}>
    {rows.map(row => <tr key={row.id}>
    <th scope="row"><div className="admin-record-title">
      {row.cardTheme && <Image src={templateArtwork(row.cardTheme, 'board', true)} alt="" width={64} height={48} />}
      <div><h3 dir="auto">{row.title}</h3><small><bdi>{row.slug}</bdi></small></div>
    </div></th>
    <td><bdi>{row.host ?? '—'}</bdi></td>
    <td>{row.createdAt ? <time dateTime={row.createdAt}>{date.format(new Date(row.createdAt))}</time> : '—'}</td>
    <td><CelebrationFunding row={row} locale={locale} /></td>
    <td><AdminBadge tone={row.status === 'ACTIVE' && !row.archivedAt ? 'success' : undefined}>
      {row.archivedAt ? t('بایگانی‌شده', 'Archived') : states[row.status] ?? row.status}
    </AdminBadge></td>
    <td>
    {!row.archivedAt && row.status !== 'CLOSED' && <details>
      <summary>{row.status === 'SUSPENDED' ? t('بازگردانی جشن', 'Restore celebration') : t('تعلیق جشن', 'Suspend celebration')}</summary>
      <form action={changeCelebrationStatus.bind(null, row.id, page, row.status, row.suspendedAt, filters)}>
        <label><input type="checkbox" name="confirmed" required /> {t('تغییر وضعیت جشن را تأیید می‌کنم', 'I confirm the celebration status change')}</label>
        <button>{t('ثبت وضعیت جشن', 'Save celebration status')}</button>
      </form>
    </details>}
    </td>
  </tr>)}</AdminDataTable>;
}

function CelebrationFunding({ row, locale }: { row: CelebrationRow; locale: string }) {
  if (row.collected == null || !row.currency) return '—';
  const collected = formatGiftAmount(row.collected, row.currency, locale);
  const target = BigInt(row.goalAmount ?? '0');
  if (target <= BigInt(0)) return <bdi>{collected}</bdi>;
  const ratio = BigInt(row.collected) * BigInt(100) / target;
  const percent = Math.max(0, Math.min(100, Number(ratio)));
  const t = translator(locale);
  const amount = formatGiftAmount(target.toString(), row.currency, locale);
  return <div className="admin-funding">
    <progress max={100} value={percent} aria-label={t('پیشرفت جمع‌آوری هدیه', 'Funding progress')} />
    <bdi>{collected}</bdi> {t('از', 'of')} <bdi>{amount}</bdi>
  </div>;
}

export function Transactions({ rows, locale }: { rows: TransactionRow[]; locale: string }) {
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
  const t = translator(locale);
  const headers = [t('مرجع پرداخت', 'Payment reference'), t('جشن', 'Celebration'), t('نوع', 'Type'), t('ارائه‌دهنده', 'Provider'),
    t('مبلغ', 'Amount'), t('ارز', 'Currency'), t('وضعیت', 'Status'), t('تاریخ', 'Date')];
  const cells = [headers, ...rows.map(row => [row.payment.id, row.payment.contribution.celebration.title, row.type,
    row.provider, row.payment.amount, row.payment.currency, row.payment.status, row.createdAt])];
  const exportText = cells.map(record => record.map(cell => {
    const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(cell) ? "'" + cell : cell;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
  return <><a className="admin-export" href={'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + exportText)}
    download="transactions.csv">{t('دریافت CSV این صفحه', 'Download this page as CSV')}</a>
    <AdminDataTable columns={[t('مرجع پرداخت', 'Payment reference'), t('جشن', 'Celebration'), t('نوع', 'Type'), t('ارائه‌دهنده', 'Provider'), t('مبلغ', 'Amount'), t('وضعیت', 'Status'), t('تاریخ', 'Date')]}>
    {rows.map(row => <tr key={row.id}>
      <th scope="row"><bdi>{row.payment.id}</bdi></th>
      <td><bdi>{row.payment.contribution.celebration.title}</bdi></td>
      <td><bdi>{row.type}</bdi></td>
      <td><bdi>{row.provider}</bdi></td>
      <td><bdi>{formatGiftAmount(row.payment.amount, row.payment.currency, locale)}</bdi></td>
      <td><AdminBadge tone={row.payment.status === 'SUCCEEDED' ? 'success' : row.payment.status === 'FAILED' ? 'danger' : 'warning'}>{
        ({ SUCCEEDED: t('پرداخت‌شده','Paid'), PENDING: t('در انتظار','Pending'), FAILED: t('ناموفق','Failed'),
          CREATED: t('ایجادشده','Created'), PROCESSING: t('در حال پردازش','Processing'), CANCELLED: t('لغوشده','Cancelled'),
          EXPIRED: t('منقضی‌شده','Expired') } as Record<string,string>)[row.payment.status] ?? row.payment.status}</AdminBadge></td>
      <td><time dateTime={row.createdAt}>{date.format(new Date(row.createdAt))}</time></td>
    </tr>)}
  </AdminDataTable></>;
}

export function Plans({ rows, page, locale }: { rows: PlanRow[]; page: number; locale: string }) {
  const t = translator(locale);
  return <ul className="admin-list">{rows.map(row => <li key={row.id}>
    <h3 dir="auto">{row.name}</h3>
    <p><bdi>{formatCreationAmount(row.price, row.currency, locale)}</bdi> · {row.status === 'ACTIVE' ? t('فعال', 'Active') : t('غیرفعال', 'Inactive')}</p>
    {row.slug === 'premium' && <form action={changePrice.bind(null, row.id, page, row.updatedAt)}>
      <label>{t('واحد پول', 'Currency')} <select name="currency" defaultValue={row.currency}>
        {['IRR', 'USD', 'EUR'].map(code => <option key={code}>{code}</option>)}
      </select></label>
      <label>{t('قیمت', 'Price')} <input name="price" inputMode="numeric" dir="ltr" pattern="0|[1-9][0-9]{0,14}" defaultValue={row.price} required /></label>
      <button>{t('ذخیرهٔ تعرفه', 'Save pricing')}</button>
    </form>}
  </li>)}</ul>;
}
