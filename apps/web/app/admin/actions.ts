'use server';

import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';

async function update(section: 'users' | 'reports', id: string, page: number, body: object) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const operation = section === 'reports' ? 'status' : 'name';
  const response = await giftApi(`admin/${section}/${encodeURIComponent(id)}/${operation}`, {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  const result = response?.ok ? 'saved' : response?.status === 409 ? 'conflict' : 'error';
  redirect(`/admin?tab=${section}&page=${page}&result=${result}`);
}

export async function review(id: string, page: number, form: FormData) {
  return update('reports', id, page, { previous: form.get('previous'), status: form.get('status') });
}

export async function rename(id: string, page: number, form: FormData) {
  return update('users', id, page, { previous: form.get('previous'), displayName: form.get('displayName') });
}
