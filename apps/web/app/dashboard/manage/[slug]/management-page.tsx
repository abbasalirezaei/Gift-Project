import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';
import '../../dashboard.css';
import './management-panel.css';

export async function managementRead<T>(slug: string, suffix: string): Promise<T | null> {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi(`owner/celebrations/${encodeURIComponent(slug)}/${suffix}`, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 404) notFound();
  return response?.ok ? response.json() as Promise<T> : null;
}

export function ManagementPage({ slug, title, children }: { slug: string; title: string; children: ReactNode }) {
  return <main className="manage-panel" dir="rtl">
    <nav className="manage-links" aria-label="ناوبری مدیریت">
      <Link href={`/dashboard/manage/${encodeURIComponent(slug)}`}>بازگشت به مدیریت جشن</Link>
    </nav>
    <h1>{title}</h1>
    {children}
  </main>;
}

export const localDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
