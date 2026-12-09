import { InterfaceLanguageProvider } from '../../../interface-language-context';
import { translator } from '../../../account/language';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { paymentAmount } from './payment-format';
import type { Payment } from './payment-data';
import styles from './payment.module.css';

export function PaymentPanel({ title, celebration, children, locale }: { locale: string; title: string; celebration: string; children: ReactNode }) {
  const t = translator(locale);
  return <InterfaceLanguageProvider locale={locale}><main className={styles.main} dir={locale === 'en-US' ? 'ltr' : 'rtl'} lang={locale}>
    <nav aria-label={t("ناوبری مشارکت مالی", "Contribution navigation")}>
      <Link className="text-link" href={celebration}> {t("بازگشت به جشن", "Back to celebration")} </Link>
    </nav>
    <header className={styles.header}>
      <p className={`ds-badge ${styles.testNotice}`} data-tone="warning"> {t("شبیه‌سازی پرداخت", "Payment simulation")} </p>
      <h1>{title}</h1>
      <p> {t("در این فرایند پولی جابه‌جا نمی‌شود.", "No money is transferred during this simulation.")} </p>
    </header>
    <section className={styles.content} aria-label={title}>{children}</section>
  </main></InterfaceLanguageProvider>;
}

export function PaymentAmount({ payment, locale }: { payment: Payment; locale: string }) {
  const t = translator(locale);
  return <dl className={styles.amount}>
    <dt> {t("مبلغ مشارکت", "Contribution amount")} </dt>
    <dd>{paymentAmount(payment.amount, payment.currency, locale)}</dd>
  </dl>;
}
