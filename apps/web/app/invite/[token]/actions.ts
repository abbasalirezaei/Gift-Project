'use server';

import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';

export async function answerInvitation(token: string, _previous: string, form: FormData) {
  const choice = form.get('choice');
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || (choice !== 'accept' && choice !== 'decline')) {
    return 'درخواست معتبر نیست.';
  }
  const headers = await sessionHeaders();
  if (!headers) return 'برای پاسخ به دعوت‌نامه وارد حساب خود شوید.';
  const response = await giftApi(`invitations/${choice}`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ token }),
  }).catch(() => null);
  if (response?.ok) return choice === 'accept' ? 'accepted' : 'declined';
  if (response?.status === 401) return 'نشست شما پایان یافته است. صفحه را دوباره باز کنید و وارد شوید.';
  if (response?.status === 404) return 'این دعوت‌نامه قابل استفاده نیست. از حساب دارای ایمیل تأییدشدهٔ دعوت‌شده استفاده کنید.';
  return 'پاسخ ثبت نشد. کمی بعد دوباره تلاش کنید.';
}
