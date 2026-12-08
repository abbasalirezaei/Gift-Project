import { formatGiftAmount } from './create/quote';
import styles from './refunds.module.css';

const dates = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
const statusNames = {
  REQUESTED: 'در انتظار بررسی',
  APPROVED: 'تأیید شد',
  PROCESSING: 'در حال پردازش',
  SUCCEEDED: 'بازپرداخت شد',
  FAILED: 'ناموفق',
  CANCELLED: 'رد شد',
};

export type RefundItem = {
  id: string;
  paymentId: string;
  amount: string;
  currency: string;
  status: keyof typeof statusNames;
  reason: string | null;
  createdAt: string;
  processedAt: string | null;
  celebrationTitle: string;
};

export type RefundList = { items: RefundItem[]; nextCursor: string | null };
export type RefundPayment = { id: string; amount: string; available: string; currency: string };

export function refundId(value: unknown): string | undefined {
  return typeof value === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value) ? value : undefined;
}

export function RefundDetails({ item, admin = false }: { item: RefundItem; admin?: boolean }) {
  return <>
    <div className={styles.rowHead}>
      <div>
        {admin && <h3 dir="auto">{item.celebrationTitle}</h3>}
        <strong><bdi>{formatGiftAmount(item.amount, item.currency)}</bdi></strong>
      </div>
      <span className={styles.state} data-status={item.status}>{statusNames[item.status]}</span>
    </div>
    {item.reason && <p className={styles.reason} dir="auto">{item.reason}</p>}
    <p className={styles.dates}>ثبت درخواست <time dateTime={item.createdAt}>{dates.format(new Date(item.createdAt))}</time>
      {item.processedAt && <> · رسیدگی <time dateTime={item.processedAt}>{dates.format(new Date(item.processedAt))}</time></>}
    </p>
    <details className={styles.reference}>
      <summary>شناسهٔ پرداخت</summary>
      <bdi>{item.paymentId}</bdi>
    </details>
  </>;
}
