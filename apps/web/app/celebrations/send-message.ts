'use server';

import { translator } from '../account/language';
import { browserLanguage } from '../interface-language';
import { redirect } from 'next/navigation';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';

export async function sendMessage(slug: string, _previous: string, form: FormData) {
  const locale = await browserLanguage();
  const t = translator(locale);
  const response = await giftApi('celebrations/' + encodeURIComponent(slug) + '/messages', {
    method: 'POST',
    headers: { ...await sessionHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify({ name: form.get('name'), text: form.get('text'), email: form.get('email'),
      kind: form.get('kind') ?? 'MESSAGE', color: form.get('color') ?? 'ink', font: form.get('font') ?? 'standard',
      requestId: form.get('requestId') ?? undefined,
      mediaId: form.get('mediaId') || undefined,
      visibility: form.get('visibility') ?? 'PRIVATE_TO_HOST', anonymous: form.has('anonymous') }),
  }).catch(() => null);
  if (response?.ok) redirect(`/c/${encodeURIComponent(slug)}/thank-you?kind=${form.get('kind') === 'SIGNATURE' ? 'signature' : 'message'}`);
  if (response?.status === 401) return t("برای ثبت پیام ابتدا وارد حساب خود شوید.", "Sign in before posting a message.");
  if (response?.status === 404) return t("این جشن در حال حاضر پیام نمی‌پذیرد.", "This celebration is currently closed to messages.");
  if (response?.status === 400) return t("اطلاعات فرم را بررسی کنید.", "Check the information in the form.");
  if (response?.status === 409) return t("این فرم قبلاً ثبت شده است. برای ارسال پیام دیگری صفحه را دوباره باز کنید.", "This form was already submitted. Reload the page to send another message.");
  return t("ثبت پیام تأیید نشد. کمی بعد دوباره تلاش کنید.", "Could not confirm your message was posted. Try again shortly.");
}
