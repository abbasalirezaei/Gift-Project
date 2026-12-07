'use server';

import { revalidatePath } from 'next/cache';
import { giftApi } from '../../../../data';
import { sessionHeaders } from '../../../../session';

type Result = { created?: boolean; message?: string; link?: string };

export async function createShareLink(slug: string, _previous: Result, form: FormData): Promise<Result> {
  const headers = await sessionHeaders();
  if (!headers) return { message: 'دوباره وارد حساب شوید.' };
  const encoded = encodeURIComponent(slug);
  const response = await giftApi(`owner/celebrations/${encoded}/share-links`, {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ requestId: form.get('requestId') }),
  }).catch(() => null);
  if (!response?.ok) return { message: 'ساخت پیوند انجام نشد.' };
  const { token } = await response.json() as { token?: string };
  revalidatePath(`/dashboard/manage/${encoded}/share`);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token)
    ? { created: true, link: `/share/${token}` } : { message: 'این درخواست قبلاً ثبت شده است.' };
}
