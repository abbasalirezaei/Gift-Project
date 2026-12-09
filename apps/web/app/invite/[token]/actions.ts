'use server';

import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { translator } from '../../account/language';
import { browserLanguage } from '../../interface-language';

export async function answerInvitation(token: string, _previous: string, form: FormData) {
  const choice = form.get('choice');
  const t = translator(await browserLanguage());
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || (choice !== 'accept' && choice !== 'decline')) {
    return t('درخواست معتبر نیست.', 'The request is invalid.');
  }
  const headers = await sessionHeaders();
  if (!headers) return t('برای پاسخ به دعوت‌نامه وارد حساب خود شوید.', 'Sign in to respond to the invitation.');
  const response = await giftApi(`invitations/${choice}`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ token }),
  }).catch(() => null);
  if (response?.ok) return choice === 'accept' ? 'accepted' : 'declined';
  if (response?.status === 401) return t('نشست شما پایان یافته است. صفحه را دوباره باز کنید و وارد شوید.', 'Your session expired. Reload the page and sign in.');
  if (response?.status === 404) return t('این دعوت‌نامه قابل استفاده نیست. از حساب دارای ایمیل تأییدشدهٔ دعوت‌شده استفاده کنید.',
    'This invitation is unavailable. Use the account with the invited, verified email address.');
  return t('پاسخ ثبت نشد. کمی بعد دوباره تلاش کنید.', 'Could not save your response. Try again shortly.');
}
