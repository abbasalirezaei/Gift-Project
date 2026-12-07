import Link from 'next/link';
import { redirect } from 'next/navigation';
import { giftApi } from '../../../../data';
import { mediaImageUrl } from '../../../../media/urls';
import { sessionHeaders } from '../../../../session';
import { ManagementPage, managementRead } from '../management-page';

export default async function ManageMedia({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ cursor?: string; result?: string }>;
}) {
  const { slug } = await params;
  const { cursor, result } = await searchParams;
  const encoded = encodeURIComponent(slug);
  const path = `/dashboard/manage/${encoded}/media`;
  const suffix = typeof cursor === 'string' ? `?cursor=${encodeURIComponent(cursor)}` : '';
  const page = await managementRead<{ title: string; status: string; items: { id: string }[]; nextCursor: string | null }>(slug, `media${suffix}`);
  async function detach(id: string, form: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const response = await giftApi(`owner/celebrations/${encoded}/media/${encodeURIComponent(id)}/detach`, {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ confirmed: form.has('confirmed') }),
    }).catch(() => null);
    redirect(`${path}?result=${response?.ok ? 'saved' : 'error'}`);
  }
  return <ManagementPage slug={slug} title="مدیریت رسانه‌های جشن">
    {result === 'saved' && <p role="status">تصویر از جشن برداشته شد.</p>}
    {result === 'error' && <p role="alert">برداشتن تصویر انجام نشد.</p>}
    {!page && <p role="alert">بارگیری رسانه‌ها انجام نشد.</p>}
    {page?.items.length === 0 && <p>تصویری به جشن پیوست نشده است.</p>}
    <div className="manage-content">{page?.items.map(asset => <article className="manage-section" key={asset.id}>
      <img src={mediaImageUrl(asset.id, slug)} alt="تصویر پیوست‌شده به جشن" loading="lazy"
        style={{ maxWidth: '100%', maxHeight: '16rem', objectFit: 'contain' }} />
      {page.status !== 'CLOSED' && <details><summary>برداشتن تصویر از جشن</summary>
        <form action={detach.bind(null, asset.id)}>
          <label><input type="checkbox" name="confirmed" required /> برداشتن از جلد و پیام‌های این جشن را تأیید می‌کنم</label>
          <button className="button">برداشتن تصویر</button>
        </form>
      </details>}
    </article>)}</div>
    {cursor && <Link href={path}>ابتدای فهرست</Link>}
    {page?.nextCursor && <Link href={`${path}?cursor=${encodeURIComponent(page.nextCursor)}`}>صفحهٔ بعد</Link>}
  </ManagementPage>;
}
