import { formatGiftAmount } from './create/quote';
import { translator } from './account/language';
import styles from './refunds.module.css';

const statusNames = {
  REQUESTED: ['در انتظار بررسی', 'Awaiting review'],
  APPROVED: ['تأیید شد', 'Approved'],
  PROCESSING: ['در حال پردازش', 'Processing'],
  SUCCEEDED: ['بازپرداخت شد', 'Refunded'],
  FAILED: ['ناموفق', 'Failed'],
  CANCELLED: ['رد شد', 'Rejected'],
} as const;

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

export function refundStatusLabel(status: RefundItem['status'], locale: string) {
  const [persian, english] = statusNames[status];
  return translator(locale)(persian, english);
}

export function RefundDetails({ item, admin = false, locale = 'fa-IR' }: { item: RefundItem; admin?: boolean; locale?: string }) {
  const t = translator(locale);
  const dates = new Intl.DateTimeFormat(locale === 'fa-IR' ? 'fa-IR-u-ca-persian' : locale, {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran',
  });
  return <>
    <div className={styles.rowHead}>
      <div>
        {admin && <h3 dir="auto">{item.celebrationTitle}</h3>}
        <strong><bdi>{formatGiftAmount(item.amount, item.currency, locale)}</bdi></strong>
      </div>
      <span className={styles.state} data-status={item.status}>{refundStatusLabel(item.status, locale)}</span>
    </div>
    {item.reason && <p className={styles.reason} dir="auto">{item.reason}</p>}
    <p className={styles.dates}>{t('ثبت درخواست', 'Requested')} <time dateTime={item.createdAt}>{dates.format(new Date(item.createdAt))}</time>
      {item.processedAt && <> · {t('رسیدگی', 'Processed')} <time dateTime={item.processedAt}>{dates.format(new Date(item.processedAt))}</time></>}
    </p>
    <details className={styles.reference}>
      <summary>{t('شناسهٔ پرداخت', 'Payment reference')}</summary>
      <bdi>{item.paymentId}</bdi>
    </details>
  </>;
}
