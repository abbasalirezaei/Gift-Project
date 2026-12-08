import Link from 'next/link';
import { notFound } from 'next/navigation';
import { paymentPaths, readPayment, validPaymentId, type Payment } from '../payment-data';
import { PaymentAmount, PaymentPanel } from '../payment-panel';
import styles from '../payment.module.css';

export const metadata = { title: 'نتیجهٔ پرداخت | هم‌هدیه', robots: { index: false } };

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
  const paths = paymentPaths(slug, id);
  return <PaymentPanel title="نتیجهٔ پرداخت" celebration={paths.celebration}>
    {payment ? <>
      <h2 role="status">{results[payment.status]}</h2>
      <PaymentAmount payment={payment} />
      <div className={styles.resultActions}>
        {payment.status === 'PENDING' && <Link className="button button-primary" href={paths.checkout}>ادامهٔ پرداخت آزمایشی</Link>}
        {(payment.status === 'FAILED' || payment.status === 'CANCELLED' || payment.status === 'EXPIRED') &&
          <Link className="button button-primary" href={paths.contribute}>مشارکت دوباره</Link>}
      </div>
    </> : <p role="alert">این پرداخت در دسترس نیست. <Link className="text-link" href={paths.contribute}>بازگشت به مشارکت مالی</Link></p>}
  </PaymentPanel>;
}
