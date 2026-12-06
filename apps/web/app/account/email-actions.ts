'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { giftApi } from '../data';
import { sessionCookie, sessionHeaders } from '../session';

export type EmailChangeState = { id?: string; email?: string; error?: string };

export async function updateAccountEmail(state: EmailChangeState, form: FormData): Promise<EmailChangeState> {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  if (form.get('intent') === 'restart') return {};
  const code = String(form.get('code') ?? '').trim().replace(/[۰-۹٠-٩]/g, (digit) =>
    String(digit.charCodeAt(0) - (digit >= '۰' ? 0x06f0 : 0x0660)));
  const body = state.id ? { id: state.id, code } : { email: form.get('email'), password: form.get('password') };
  const response = await giftApi(`account/email/${state.id ? 'verify' : 'request'}`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  const result = await response?.json().catch(() => null);
  if (!response?.ok) {
    const message = result?.message;
    return { ...state, error: typeof message === 'string' && /[\u0600-\u06ff]/.test(message) ? message : 'تغییر ایمیل انجام نشد. دوباره تلاش کنید.' };
  }
  if (state.id) {
    (await cookies()).delete(sessionCookie);
    redirect('/login?emailChanged=1');
  }
  if (typeof result?.id !== 'string') return { error: 'درخواست تغییر ایمیل ثبت نشد.' };
  return { id: result.id, email: String(form.get('email')).trim() };
}
