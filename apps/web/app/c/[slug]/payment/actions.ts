import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { giftApi } from '../../../data';
import { participationLogin } from '../../../participation-return';
import { sessionHeaders } from '../../../session';
import { guestPaymentCookie, paymentPaths, paymentRequest, validPaymentId, type Payment } from './payment-data';

async function message(response: Response | null, fallback: string) {
  if (response?.status === 400 || response?.status === 409) {
    const error = await response.json().catch(() => null) as { message?: unknown } | null;
    if (typeof error?.message === 'string') return error.message;
  }
  return fallback;
}

export async function createPayment(slug: string, requestId: string, guestToken: string, fields: FormData) {
  const paths = paymentPaths(slug);
  const raw = fields.get('amount');
  const amount = typeof raw === 'string'
    ? raw.trim().replace(/[۰-۹٠-٩]/g, digit => {
      const zero = digit >= '۰' ? '۰' : '٠';
      return String(digit.charCodeAt(0) - zero.charCodeAt(0));
    })
    : '';
  if (!/^[1-9]\d{0,17}$/.test(amount)) return 'مبلغ مشارکت را به‌صورت عدد صحیح وارد کنید.';
  const body = JSON.stringify({
    requestId, amount, name: fields.get('name'), email: fields.get('email'), anonymous: fields.get('anonymous') === 'on',
  });
  const send = (headers: Record<string, string>) => giftApi(paths.endpoint, {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body,
  }).catch(() => null);
  const session = await sessionHeaders();
  let response = session ? await send(session) : null;
  const guest = !session || response?.status === 401;
  if (guest) response = await send({ 'x-gift-checkout-token': guestToken });
  if (response?.status === 401) redirect(participationLogin(paths.contribute));
  if (!response?.ok) return message(response, 'ثبت مشارکت ممکن نشد. دوباره تلاش کنید.');
  const { id } = await response.json() as Payment;
  if (!validPaymentId(id)) return 'شناسهٔ پرداخت دریافت نشد. دوباره تلاش کنید.';
  if (guest) {
    (await cookies()).set(guestPaymentCookie(id), guestToken, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: paths.base,
    });
  }
  redirect(paymentPaths(slug, id).checkout);
}

export async function simulatePayment(slug: string, id: string, fields: FormData) {
  if (!validPaymentId(id)) return 'شناسهٔ پرداخت معتبر نیست.';
  const outcome = fields.get('outcome');
  if (outcome !== 'SUCCEEDED' && outcome !== 'FAILED' && outcome !== 'CANCELLED') return 'نتیجهٔ شبیه‌سازی را انتخاب کنید.';
  const response = await paymentRequest(slug, id, outcome);
  if (response?.ok || response?.status === 409) redirect(paymentPaths(slug, id).result);
  return 'به‌روزرسانی پرداخت ممکن نشد. دوباره تلاش کنید.';
}
