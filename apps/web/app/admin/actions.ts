'use server';

import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { occasionCatalog } from '../occasion-catalog';

async function update(section: 'users' | 'reports' | 'celebrations' | 'plans', id: string, page: number, body: object, operation: string, filters = '') {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi(`admin/${section}/${encodeURIComponent(id)}/${operation}`, {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  const result = response?.ok ? 'saved' : response?.status === 409 ? 'conflict' : 'error';
  redirect(`/admin?tab=${section}&page=${page}&result=${result}${filters ? '&' + filters : ''}`);
}

export async function review(id: string, page: number, filters: string, form: FormData) {
  return update('reports', id, page, { previous: form.get('previous'), status: form.get('status'), resolutionNote: form.get('resolutionNote') }, 'status', filters);
}

export async function rename(id: string, page: number, form: FormData) {
  return update('users', id, page, { previous: form.get('previous'), displayName: form.get('displayName') }, 'name');
}

export async function changeCelebrationStatus(id: string, page: number, previous: string, suspendedAt: string | null, form: FormData) {
  if (form.get('confirmed') !== 'on') redirect(`/admin?tab=celebrations&page=${page}&result=error`);
  return update('celebrations', id, page, { previous, suspendedAt }, 'status');
}

export async function changePrice(id: string, page: number, version: string, form: FormData) {
  return update('plans', id, page, { version, price: form.get('price'), currency: form.get('currency') }, 'price');
}

export async function changeUserStatus(id: string, page: number, previous: string | null, form: FormData) {
  if (form.get('confirmed') !== 'on') redirect(`/admin?page=${page}&result=error`);
  return update('users', id, page, { previous, blocked: previous === null }, 'status');
}

export async function saveTemplate(id: string | null, page: number, form: FormData) {
  const category = occasionCatalog.find(({ slug }) => slug === form.get('category'));
  return templateWrite(id ? `${encodeURIComponent(id)}/edit` : '', page, {
    slug: form.get('slug'), name: form.get('name'), description: form.get('description'),
    category: category?.slug, occasion: category?.occasion, kind: form.get('kind'),
    access: form.get('access'), cardTheme: form.get('cardTheme'),
    sortOrder: Number(form.get('sortOrder')), version: form.get('version'),
  });
}

export async function changeTemplateStatus(id: string, page: number, form: FormData) {
  return templateWrite(`${encodeURIComponent(id)}/status`, page, {
    version: form.get('version'), status: form.get('status'),
  });
}

async function templateWrite(path: string, page: number, body: object) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi(path ? `admin/templates/${path}` : 'admin/templates', {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  const result = response?.ok ? 'saved' : response?.status === 409 ? 'conflict' : 'error';
  redirect(`/admin?tab=templates&page=${page}&result=${result}`);
}
