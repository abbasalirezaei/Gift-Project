import { browserLanguage } from '../../../interface-language';
import { translator } from '../../../account/language';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { simulatePayment } from '../payment/actions';
import { paymentPaths, readPayment, validPaymentId } from '../payment/payment-data';
import { SimulationForm } from '../payment/payment-forms';
import { PaymentAmount, PaymentPanel } from '../payment/payment-panel';

export const metadata = { title: 'پرداخت آزمایشی | هم‌هدیه', robots: { index: false } };

export default async function CheckoutPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ payment?: string }>;
}) {
  const [{ slug }, { payment: id }] = await Promise.all([params, searchParams]);
  if (!validPaymentId(id)) notFound();
  const paymentId = id;
  const payment = await readPayment(slug, paymentId);
  const locale = await browserLanguage();
  const t = translator(locale);
  const paths = paymentPaths(slug, paymentId);
  if (payment && payment.status !== 'PENDING') redirect(paths.result);
  async function submit(_previous: string, fields: FormData) {
    'use server';
    return simulatePayment(slug, paymentId, fields);
  }

  return <PaymentPanel locale={locale} title={t("پرداخت آزمایشی", "Test payment")} celebration={paths.celebration}>
    {payment ? <>
      <PaymentAmount locale={locale} payment={payment} />
      <SimulationForm action={submit} />
    </> : <p role="alert"> {t("این پرداخت در دسترس نیست.", "This payment is unavailable.")} <Link className="text-link" href={paths.contribute}> {t("بازگشت به مشارکت مالی", "Back to contribution")} </Link></p>}
  </PaymentPanel>;
}
