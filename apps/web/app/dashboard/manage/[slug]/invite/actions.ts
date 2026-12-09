'use server';

import { revalidatePath } from 'next/cache';
import { giftApi } from '../../../../data';
import { sessionHeaders } from '../../../../session';

type Result = { ok?: boolean; message?: string; link?: string };

export async function changeInvitation(slug: string, id: string | null, _state: Result, form: FormData): Promise<Result> {
  const headers = await sessionHeaders();
  if (!headers) return { message: 'دوباره وارد حساب شوید.' };
  const action = form.get('action');
  if (id && action !== 'resend' && action !== 'revoke') return { message: 'درخواست معتبر نیست.' };
  if (id && action === 'revoke' && !form.has('confirmed')) return { message: 'برای لغو، دعوت‌نامه را تأیید کنید.' };
  const encoded = encodeURIComponent(slug);
  const endpoint = `owner/celebrations/${encoded}/invitations${id ? `/${encodeURIComponent(id)}/${action}` : ''}`;
  const response = await giftApi(endpoint, {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify(id ? {} : { email: form.get('email'), requestId: form.get('requestId') }),
  }).catch(() => null);
  if (!response?.ok) return { message: response?.status === 401 ? 'دوباره وارد حساب شوید.' : 'تغییر دعوت‌نامه انجام نشد.' };
  const result = await response.json() as { token?: string; delivered?: boolean };
  revalidatePath(`/dashboard/manage/${encoded}/invite`);
  if (id && action === 'revoke') return { ok: true, message: 'دعوت‌نامه لغو شد.' };
  return {
    ok: true,
    message: result.token ? result.delivered ? 'ایمیل دعوت ارسال شد.' : 'ایمیل ارسال نشد. می‌توانید لینک را به‌اشتراک بگذارید.' : 'دعوت‌نامه قبلاً ثبت شده است.',
    ...(result.token && /^[A-Za-z0-9_-]{43}$/.test(result.token) ? { link: `/invite/${result.token}` } : {}),
  };
}
