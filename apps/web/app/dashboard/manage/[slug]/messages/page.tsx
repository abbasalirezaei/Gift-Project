import Link from 'next/link';
import { redirect } from 'next/navigation';
import { giftApi } from '../../../../data';
import { sessionHeaders } from '../../../../session';
import { localDate, ManagementPage, managementRead } from '../management-page';

type Note = { id: string; author: string; body: string | null; visibility: string; moderationStatus: string;
  createdAt: string; hiddenByHost: boolean; pinnedAt: string | null; removedByHostAt: string | null };
export const metadata = { title: 'مدیریت پیام‌های جشن | هم‌هدیه', robots: { index: false } };

export default async function ModerationPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ cursor?: string; result?: string }>;
}) {
  const { slug } = await params;
  const { cursor, result } = await searchParams;
  const encoded = encodeURIComponent(slug);
  const path = `/dashboard/manage/${encoded}/messages`;
  const pagination = typeof cursor === 'string' ? `?cursor=${encodeURIComponent(cursor)}` : '';
  const page = await managementRead<{ title: string; status: string; items: Note[]; nextCursor: string | null }>(slug, `moderation${pagination}`);

  async function moderate(id: string, action: string, form: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const response = await giftApi(`owner/celebrations/${encoded}/moderation/${encodeURIComponent(id)}`, {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ action, confirmed: form.has('confirmed') }),
    }).catch(() => null);
    if (response?.status === 401) redirect('/login');
    const query = new URLSearchParams({ result: response?.ok ? 'saved' : 'error' });
    if (typeof cursor === 'string') query.set('cursor', cursor);
    redirect(`${path}?${query}`);
  }

  return <ManagementPage slug={slug} title="مدیریت پیام‌ها">
    {result === 'saved' && <p role="status">تغییر پیام ثبت شد.</p>}
    {result === 'error' && <p role="alert">تغییر پیام انجام نشد.</p>}
    {!page ? <p role="alert">بارگیری پیام‌ها انجام نشد. <Link href={path}>ابتدای فهرست</Link></p> : <>
      <p>{page.title}</p>
      {!page.items.length && <p>پیامی در این صفحه نیست.</p>}
      <div className="manage-content">{page.items.map(note => {
        const editable = page.status !== 'CLOSED' && note.moderationStatus === 'VISIBLE' && !note.removedByHostAt;
        return <article className="manage-section" key={note.id}>
          <h2><bdi>{note.author}</bdi></h2>
          <p><time dateTime={note.createdAt}>{localDate.format(new Date(note.createdAt))}</time>
            {' · '}{note.visibility === 'PUBLIC' ? 'عمومی' : 'خصوصی برای میزبان'}
            {note.hiddenByHost && ' · پنهان'}{note.pinnedAt && ' · سنجاق‌شده'}{note.removedByHostAt && ' · حذف‌شده'}</p>
          {note.body && <blockquote dir="auto">{note.body}</blockquote>}
          {editable && <div className="manage-links">
            <form action={moderate.bind(null, note.id, note.hiddenByHost ? 'restore' : 'hide')}>
              <button className="button">{note.hiddenByHost ? 'بازگرداندن نمایش' : 'پنهان کردن'}</button>
            </form>
            {note.visibility === 'PUBLIC' && !note.hiddenByHost && <form action={moderate.bind(null, note.id, note.pinnedAt ? 'unpin' : 'pin')}>
              <button className="button">{note.pinnedAt ? 'برداشتن سنجاق' : 'سنجاق کردن'}</button>
            </form>}
            <details><summary>حذف پیام</summary>
              <form action={moderate.bind(null, note.id, 'remove')}>
                <p>پیام از نمایش خارج می‌شود. رکورد مشارکت و پرداخت حفظ می‌شوند.</p>
                <label><input type="checkbox" name="confirmed" required /> حذف پیام را تأیید می‌کنم</label>
                <button className="button">تأیید حذف پیام</button>
              </form>
            </details>
          </div>}
        </article>;
      })}</div>
      {cursor && <Link href={path}>ابتدای فهرست</Link>}
      {page.nextCursor && <Link href={`${path}?cursor=${encodeURIComponent(page.nextCursor)}`}>صفحهٔ بعد</Link>}
    </>}
  </ManagementPage>;
}
