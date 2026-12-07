'use server';

import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';

export async function reportMessage(slug: string, contributionId: string, _previous: string, form: FormData) {
  const headers = await sessionHeaders();
  if (!headers) return 'برای ارسال گزارش وارد حساب شوید.';
  const response = await giftApi('reports', {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ slug, contributionId, requestId: form.get('requestId'), type: form.get('type'), details: form.get('details') }),
  }).catch(() => null);
  if (response?.ok) return 'sent';
  if (response?.status === 401) return 'نشست شما پایان یافته است. دوباره وارد حساب شوید.';
  if (response?.status === 404) return 'این پیام دیگر در دسترس نیست.';
  return 'گزارش ثبت نشد. اطلاعات را بررسی کنید و دوباره تلاش کنید.';
}
