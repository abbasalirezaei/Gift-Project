'use server';

import { giftApi } from '../data';
import { sessionHeaders } from '../session';

export async function sendMessage(slug: string, _previous: string, form: FormData) {
  const response = await giftApi('celebrations/' + encodeURIComponent(slug) + '/messages', {
    method: 'POST',
    headers: { ...await sessionHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify({ name: form.get('name'), text: form.get('text'), email: form.get('email'),
      visibility: form.get('visibility') ?? 'PRIVATE_TO_HOST', anonymous: form.has('anonymous') }),
  }).catch(() => null);
  if (response?.ok) return 'sent';
  if (response?.status === 401) return 'برای ثبت پیام ابتدا وارد حساب خود شوید.';
  if (response?.status === 404) return 'این جشن در حال حاضر پیام نمی‌پذیرد.';
  if (response?.status === 400) return 'اطلاعات فرم را بررسی کنید.';
  return 'ثبت پیام تأیید نشد. کمی بعد دوباره تلاش کنید.';
}
