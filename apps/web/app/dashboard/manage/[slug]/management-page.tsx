import { WorkspaceNav } from '../../workspace-nav';
import { translator } from '../../../account/language';
import { browserLanguage, interfaceLanguage } from '../../../interface-language';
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

export async function managementLocale() {
  const headers = await sessionHeaders();
  return headers ? interfaceLanguage(headers) : browserLanguage();
}

export function managementDate(locale: string) {
  return new Intl.DateTimeFormat(locale === 'fa-IR' ? 'fa-IR-u-ca-persian' : locale, {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran',
  });
}

export function ManagementPage({ slug, title, children, locale = 'fa-IR' }: { slug: string; title: string; children: ReactNode; locale?: string }) {
  const t = translator(locale);
  return <main className="manage-panel" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <WorkspaceNav locale={locale} />
    <nav className="manage-links" aria-label={t("ناوبری مدیریت", "Management navigation")}>
      <Link href={`/dashboard/manage/${encodeURIComponent(slug)}`}>{t("بازگشت به مدیریت جشن", "Back to celebration management")}</Link>
    </nav>
    <h1>{title}</h1>
    {children}
  </main>;
}

export const localDate = managementDate('fa-IR');
