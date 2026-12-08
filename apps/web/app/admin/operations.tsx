import { translator } from '../account/language';
import { formatCreationAmount, formatGiftAmount } from '../create/quote';
import { changeCelebrationStatus, changePrice } from './actions';

export type CelebrationRow = { id: string; slug: string; title: string; status: string; archivedAt: string | null; suspendedAt: string | null };
export type TransactionRow = { id: string; type: string; provider: string; createdAt: string; payment: {
  id: string; amount: string; currency: string; status: string; contribution: { celebration: { title: string } };
} };
export type PlanRow = { id: string; slug: string; name: string; price: string; currency: string; status: string; updatedAt: string };

export function Celebrations({ rows, page, locale }: { rows: CelebrationRow[]; page: number; locale: string }) {
  const t = translator(locale);
  const states: Record<string, string> = {
    DRAFT: t('پیش‌نویس', 'Draft'), ACTIVE: t('منتشرشده', 'Published'), CLOSED: t('بسته', 'Closed'),
    PAUSED: t('متوقف', 'Paused'), SUSPENDED: t('تعلیق‌شده', 'Suspended'),
  };
  return <ul className="admin-list">{rows.map(row => <li key={row.id}>
    <h3 dir="auto">{row.title}</h3>
    <p><bdi>{row.slug}</bdi> · {row.archivedAt ? t('بایگانی‌شده', 'Archived') : states[row.status]}</p>
    {!row.archivedAt && row.status !== 'CLOSED' && <details>
      <summary>{row.status === 'SUSPENDED' ? t('بازگردانی جشن', 'Restore celebration') : t('تعلیق جشن', 'Suspend celebration')}</summary>
      <form action={changeCelebrationStatus.bind(null, row.id, page, row.status, row.suspendedAt)}>
        <label><input type="checkbox" name="confirmed" required /> {t('تغییر وضعیت جشن را تأیید می‌کنم', 'I confirm the celebration status change')}</label>
        <button>{t('ثبت وضعیت جشن', 'Save celebration status')}</button>
      </form>
    </details>}
  </li>)}</ul>;
}

export function Transactions({ rows, locale }: { rows: TransactionRow[]; locale: string }) {
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
  return <ul className="admin-list">{rows.map(row => <li key={row.id}>
    <h3 dir="auto">{row.payment.contribution.celebration.title}</h3>
    <p>{row.type} · {row.payment.status} · <bdi>{formatGiftAmount(row.payment.amount, row.payment.currency, locale)}</bdi></p>
    <p><bdi>{row.provider}</bdi> · <time dateTime={row.createdAt}>{date.format(new Date(row.createdAt))}</time></p>
    <p><bdi>{row.payment.id}</bdi></p>
  </li>)}</ul>;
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
