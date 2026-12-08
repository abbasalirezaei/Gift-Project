import { randomBytes, randomUUID } from 'node:crypto';
import Link from 'next/link';
import { giftApi } from '../../../data';
import { participationLogin } from '../../../participation-return';
import { sessionHeaders } from '../../../session';
import { createPayment } from '../payment/actions';
import { paymentPaths, type ContributionOptions } from '../payment/payment-data';
import { ContributionForm } from '../payment/payment-forms';
import { PaymentPanel } from '../payment/payment-panel';

export const metadata = { title: 'مشارکت مالی | هم‌هدیه', robots: { index: false } };

export default async function ContributePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const paths = paymentPaths(slug);
  const headers = await sessionHeaders();
  const readOptions = (headers?: Record<string, string>) => giftApi(`${paths.endpoint}/options`, { headers }).catch(() => null);
  let response = await readOptions(headers ?? undefined);
  if (headers && response?.status === 401) response = await readOptions();
  const options = response?.ok ? await response.json() as ContributionOptions : null;
  const requestId = randomUUID();
  const guestToken = randomBytes(32).toString('base64url');
  async function submit(_previous: string, fields: FormData) {
    'use server';
    return createPayment(slug, requestId, guestToken, fields);
  }

  return <PaymentPanel title="مشارکت مالی" celebration={paths.celebration}>
    {options ? <>
      <h2 dir="auto">{options.title}</h2>
      {options.signedIn || options.guestAllowed
        ? <ContributionForm action={submit} options={options} />
        : <p><Link className="button button-primary" href={participationLogin(paths.contribute)}>ورود برای مشارکت مالی</Link></p>}
    </> : response?.status === 404
      ? <p>مشارکت مالی برای این جشن در دسترس نیست.</p>
      : <p role="alert">بارگیری اطلاعات مشارکت ممکن نشد. <Link className="text-link" href={paths.contribute}>تلاش دوباره</Link></p>}
  </PaymentPanel>;
}
