import { WorkspaceNav } from '../../workspace-nav';
import { ManagementTools } from './management-tools';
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

export async function ManagementPage({ slug, title, children, locale = 'fa-IR', current }: {
  slug: string; title: string; children: ReactNode; locale?: string; current?: string;
}) {
  const t = translator(locale);
  const headers = await sessionHeaders();
  const response = headers && await giftApi(`owner/celebrations/${encodeURIComponent(slug)}`, { headers }).catch(() => null);
  const record: { managementRole?: string; status?: string; archivedAt?: string } | null =
    response?.ok ? await response.json().catch(() => null) : null;
  return <main className="manage-panel manage-workspace manage-subpage" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <WorkspaceNav locale={locale} />
    <header className="manage-header manage-screen">
      <div className="manage-header-identity">
        <Link className="manage-back" href={`/dashboard/manage/${encodeURIComponent(slug)}`}>{t("بازگشت به مدیریت جشن", "Back to celebration management")}</Link>
        <h1>{title}</h1>
      </div>
    </header>
    <div className="manage-subpage-tools"><ManagementTools slug={slug} locale={locale} current={current}
      owner={record?.managementRole === 'OWNER'} closed={!record || record.status === 'CLOSED' || !!record.archivedAt} /></div>
    <div className="manage-subpage-content">{children}</div>
  </main>;
}

export const localDate = managementDate('fa-IR');
