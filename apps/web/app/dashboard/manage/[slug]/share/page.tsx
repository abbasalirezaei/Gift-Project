import { redirect } from 'next/navigation';
import { giftApi } from '../../../../data';
import { sessionHeaders } from '../../../../session';
import { localDate, ManagementPage, managementRead } from '../management-page';
import { ShareForm } from './share-form';

export const metadata = { title: 'پیوندهای اشتراک | هم‌هدیه', robots: { index: false } };

export default async function ManageShareLinks({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ result?: string }>;
}) {
  const { slug } = await params;
  const { result } = await searchParams;
  const encoded = encodeURIComponent(slug);
  const page = await managementRead<{ canCreate: boolean; links: { id: string; createdAt: string; expiresAt: string; revokedAt: string | null }[] }>(slug, 'share-links');
  async function revoke(id: string, form: FormData) {
    'use server';
    const path = `/dashboard/manage/${encoded}/share`;
    if (!form.has('confirmed')) redirect(`${path}?result=error`);
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const response = await giftApi(`owner/celebrations/${encoded}/share-links/${encodeURIComponent(id)}/revoke`, { method: 'POST', headers }).catch(() => null);
    redirect(`${path}?result=${response?.ok ? 'revoked' : 'error'}`);
  }
  return <ManagementPage current="share" slug={slug} title="پیوندهای اشتراک">
    <p>این پیوند به جشن منتشرشده هدایت می‌کند. لغو آن فقط همین پیوند را غیرفعال می‌کند.</p>
    {result === 'revoked' && <p role="status">پیوند لغو شد.</p>}
    {result === 'error' && <p role="alert">لغو پیوند انجام نشد.</p>}
    {!page && <p role="alert">بارگیری پیوندها انجام نشد.</p>}
    {page?.canCreate && <ShareForm slug={slug} />}
    {page && !page.canCreate && <p>ساخت پیوند برای جشن فعال عمومی یا در دسترس با پیوند ممکن است.</p>}
    <ul className="manage-record-list">{page?.links.map(link => <li key={link.id}>
      <div className="manage-section-heading">
        <time dateTime={link.createdAt}>{localDate.format(new Date(link.createdAt))}</time>
        <span className="ds-badge" data-tone={link.revokedAt || new Date(link.expiresAt) <= new Date() ? undefined : 'success'}>
          {link.revokedAt ? 'لغوشده' : new Date(link.expiresAt) <= new Date() ? 'منقضی' : 'فعال'}
        </span>
      </div>
      {!link.revokedAt && <details className="manage-confirm">
        <summary>لغو پیوند</summary>
        <form action={revoke.bind(null, link.id)}>
          <label><input type="checkbox" name="confirmed" required /> لغو این پیوند را تأیید می‌کنم</label>
          <button className="button button-secondary">تأیید لغو پیوند</button>
        </form>
      </details>}
    </li>)}</ul>
  </ManagementPage>;
}
