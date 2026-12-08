import { browserLanguage } from '../../../interface-language';
import { translator } from '../../../account/language';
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
  const locale = await browserLanguage();
  const t = translator(locale);
  const paths = paymentPaths(slug);
  const raw = fields.get('amount');
  const amount = typeof raw === 'string'
    ? raw.trim().replace(/[۰-۹٠-٩]/g, digit => {
      const zero = digit >= '۰' ? '۰' : '٠';
      return String(digit.charCodeAt(0) - zero.charCodeAt(0));
    })
    : '';
  if (!/^[1-9]\d{0,17}$/.test(amount)) return t("مبلغ مشارکت را به‌صورت عدد صحیح وارد کنید.", "Enter a whole number for the contribution amount.");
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
  if (!response?.ok) return locale === 'en-US' ? t(t("ثبت مشارکت ممکن نشد. دوباره تلاش کنید.", "Could not create the contribution. Try again."), 'Could not create the contribution. Try again.') : message(response, t("ثبت مشارکت ممکن نشد. دوباره تلاش کنید.", "Could not create the contribution. Try again."));
  const { id } = await response.json() as Payment;
  if (!validPaymentId(id)) return t("شناسهٔ پرداخت دریافت نشد. دوباره تلاش کنید.", "No payment reference was returned. Try again.");
  if (guest) {
    (await cookies()).set(guestPaymentCookie(id), guestToken, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: paths.base,
    });
  }
  redirect(paymentPaths(slug, id).checkout);
}

export async function simulatePayment(slug: string, id: string, fields: FormData) {
  const locale = await browserLanguage();
  const t = translator(locale);
  if (!validPaymentId(id)) return t("شناسهٔ پرداخت معتبر نیست.", "The payment reference is invalid.");
  const outcome = fields.get('outcome');
  if (outcome !== 'SUCCEEDED' && outcome !== 'FAILED' && outcome !== 'CANCELLED') return t("نتیجهٔ شبیه‌سازی را انتخاب کنید.", "Choose a simulated outcome.");
  const response = await paymentRequest(slug, id, outcome);
  if (response?.ok || response?.status === 409) redirect(paymentPaths(slug, id).result);
  return t("به‌روزرسانی پرداخت ممکن نشد. دوباره تلاش کنید.", "Could not update the payment. Try again.");
}
