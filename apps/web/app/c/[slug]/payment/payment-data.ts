import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';

export type ContributionOptions = {
  title: string;
  currency: string;
  signedIn: boolean;
  guestAllowed: boolean;
  requireName: boolean;
  requireEmail: boolean;
  anonymousAllowed: boolean;
};

export type PaymentOutcome = 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
export type Payment = {
  id: string;
  amount: string;
  currency: string;
  createdAt: string;
  status: 'CREATED' | 'PENDING' | 'PROCESSING' | 'EXPIRED' | PaymentOutcome;
};

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function validPaymentId(value: unknown): value is string {
  return typeof value === 'string' && uuid.test(value);
}

export function paymentPaths(slug: string, id?: string) {
  const encoded = encodeURIComponent(slug);
  const base = `/c/${encoded}`;
  const query = id ? `?payment=${encodeURIComponent(id)}` : '';
  return {
    base,
    celebration: `/celebrations/${encoded}`,
    contribute: `${base}/contribute`,
    checkout: `${base}/checkout${query}`,
    result: `${base}/payment/result${query}`,
    endpoint: `celebrations/${encoded}/payments`,
  };
}

export function guestPaymentCookie(id: string) {
  return `gift_checkout_${id.toLowerCase()}`;
}

export async function paymentRequest(slug: string, id: string, outcome?: PaymentOutcome) {
  const { endpoint } = paymentPaths(slug);
  const url = `${endpoint}/${encodeURIComponent(id)}${outcome === undefined ? '' : '/simulate'}`;
  const send = (headers: Record<string, string>) => giftApi(url, outcome === undefined ? { headers } : {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ outcome }),
  }).catch(() => null);
  const session = await sessionHeaders();
  if (session) {
    const response = await send(session);
    if (response?.status !== 404 && response?.status !== 401) return response;
  }
  const guest = (await cookies()).get(guestPaymentCookie(id))?.value;
  return guest && /^[\w-]{43}$/.test(guest) ? send({ 'x-gift-checkout-token': guest }) : null;
}

export async function readPayment(slug: string, id: unknown) {
  if (!validPaymentId(id)) notFound();
  const response = await paymentRequest(slug, id);
  if (!response || !response.ok) return null;
  return await response.json() as Payment;
}
