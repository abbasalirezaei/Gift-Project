'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { giftApi } from '../data';
import { sessionCookie, sessionHeaders } from '../session';

export async function logout() {
  const headers = await sessionHeaders();
  if (headers) {
    const response = await giftApi('auth/logout', { method: 'POST', headers }).catch(() => null);
    if (!response?.ok) redirect('/dashboard?result=logout-error');
  }
  (await cookies()).delete(sessionCookie);
  redirect('/');
}

async function updateDraft(slug: string, operation: 'edit' | 'publish', body: object) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi(`owner/celebrations/${encodeURIComponent(slug)}/${operation}`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  redirect(`/dashboard?result=${response?.ok ? operation : 'update-error'}`);
}

export async function editDraft(slug: string, form: FormData) {
  await updateDraft(slug, 'edit', { title: form.get('title'), description: form.get('description'), occasion: form.get('occasion'), cardTheme: form.get('cardTheme') });
}

export async function publishDraft(slug: string, form: FormData) {
  await updateDraft(slug, 'publish', { visibility: form.get('visibility') });
}

export async function createCelebration(form: FormData) {
  const token = (await cookies()).get('gift_session')?.value;
  if (!token) redirect('/login');
  const body = Object.fromEntries(
    ['title', 'description', 'beneficiaryName', 'occasion', 'cardTheme'].map((key) => [key, form.get(key)]),
  );
  const response = await giftApi('owner/celebrations', {
    method: 'POST',
    headers: { cookie: `gift_session=${encodeURIComponent(token)}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  redirect(response?.ok ? '/dashboard?result=created' :
    response?.status === 400 ? '/dashboard?result=invalid' : '/dashboard?result=unavailable');
}
