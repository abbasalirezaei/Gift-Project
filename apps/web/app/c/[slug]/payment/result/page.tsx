import { browserLanguage } from '../../../../interface-language';
import { translator } from '../../../../account/language';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { paymentPaths, readPayment, validPaymentId, type Payment } from '../payment-data';
import { PaymentAmount, PaymentPanel } from '../payment-panel';
import styles from '../payment.module.css';

export const metadata = { title: 'نتیجهٔ پرداخت | هم‌هدیه', robots: { index: false } };

const englishResults: Record<Payment['status'], string> = { CREATED: 'The test payment is not ready.', PENDING: 'The test payment is pending.', PROCESSING: 'The test payment is processing.', SUCCEEDED: 'The test payment succeeded.', FAILED: 'The test payment failed.', CANCELLED: 'The test payment was cancelled.', EXPIRED: 'The test payment expired.' };

const results: Record<Payment['status'], string> = {
  CREATED: 'پرداخت آزمایشی هنوز آماده نشده است.',
  PENDING: 'پرداخت آزمایشی در انتظار نتیجه است.',
  PROCESSING: 'پرداخت آزمایشی در حال پردازش است.',
  SUCCEEDED: 'پرداخت آزمایشی موفق بود.',
  FAILED: 'پرداخت آزمایشی ناموفق بود.',
  CANCELLED: 'پرداخت آزمایشی لغو شد.',
  EXPIRED: 'مهلت پرداخت آزمایشی پایان یافت.',
};

export default async function PaymentResultPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ payment?: string }>;
}) {
  const [{ slug }, { payment: id }] = await Promise.all([params, searchParams]);
  if (!validPaymentId(id)) notFound();
  const payment = await readPayment(slug, id);
  const locale = await browserLanguage();
  const t = translator(locale);
  const paths = paymentPaths(slug, id);
  return <PaymentPanel locale={locale} title={t("نتیجهٔ پرداخت", "Payment result")} celebration={paths.celebration}>
    {payment ? <>
      <h2 className={styles.resultState} data-tone={payment.status === 'SUCCEEDED' ? 'success' :
        ['FAILED', 'CANCELLED', 'EXPIRED'].includes(payment.status) ? 'error' : 'warning'} role="status">
        {t(results[payment.status], englishResults[payment.status])}
      </h2>
      <PaymentAmount locale={locale} payment={payment} />
      <div className={styles.resultActions}>
        {payment.status === 'PENDING' && <Link className="button button-primary" href={paths.checkout}> {t("ادامهٔ پرداخت آزمایشی", "Continue test payment")} </Link>}
        {(payment.status === 'FAILED' || payment.status === 'CANCELLED' || payment.status === 'EXPIRED') &&
          <Link className="button button-primary" href={paths.contribute}> {t("مشارکت دوباره", "Contribute again")} </Link>}
      </div>
    </> : <p role="alert"> {t("این پرداخت در دسترس نیست.", "This payment is unavailable.")} <Link className="text-link" href={paths.contribute}> {t("بازگشت به مشارکت مالی", "Back to contribution")} </Link></p>}
  </PaymentPanel>;
}
