import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatGiftAmount } from '../../../create/quote';
import type { Payment } from './payment-data';
import styles from './payment.module.css';

export function PaymentPanel({ title, celebration, children }: { title: string; celebration: string; children: ReactNode }) {
  return <main className={styles.main} dir="rtl">
    <nav aria-label="ناوبری مشارکت مالی">
      <Link className="text-link" href={celebration}>بازگشت به جشن</Link>
    </nav>
    <header className={styles.header}>
      <p className={styles.testNotice}>شبیه‌سازی پرداخت</p>
      <h1>{title}</h1>
      <p>در این فرایند پولی جابه‌جا نمی‌شود.</p>
    </header>
    <section className={styles.content} aria-label={title}>{children}</section>
  </main>;
}

export function PaymentAmount({ payment }: { payment: Payment }) {
  return <dl className={styles.amount}>
    <dt>مبلغ مشارکت</dt>
    <dd>{formatGiftAmount(payment.amount, payment.currency)}</dd>
  </dl>;
}
