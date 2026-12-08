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
  const paths = paymentPaths(slug, paymentId);
  if (payment && payment.status !== 'PENDING') redirect(paths.result);
  async function submit(_previous: string, fields: FormData) {
    'use server';
    return simulatePayment(slug, paymentId, fields);
  }

  return <PaymentPanel title="پرداخت آزمایشی" celebration={paths.celebration}>
    {payment ? <>
      <PaymentAmount payment={payment} />
      <SimulationForm action={submit} />
    </> : <p role="alert">این پرداخت در دسترس نیست. <Link className="text-link" href={paths.contribute}>بازگشت به مشارکت مالی</Link></p>}
  </PaymentPanel>;
}
