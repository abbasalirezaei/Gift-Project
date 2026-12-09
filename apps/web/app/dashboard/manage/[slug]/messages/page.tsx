import { ManagementNotice, ManagementPagination } from '../management-records';
import { translator } from '../../../../account/language';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { giftApi } from '../../../../data';
import { sessionHeaders } from '../../../../session';
import { ManagementPage, managementRead, managementLocale, managementDate } from '../management-page';

type Note = { id: string; author: string; body: string | null; visibility: string; moderationStatus: string;
  createdAt: string; hiddenByHost: boolean; pinnedAt: string | null; removedByHostAt: string | null };
export async function generateMetadata() {
  return { title: translator(await managementLocale())('مدیریت پیام‌های جشن | هم‌هدیه', 'Manage messages | Hamhediyeh'), robots: { index: false } };
}

export default async function ModerationPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ cursor?: string; result?: string }>;
}) {
  const locale = await managementLocale();
  const t = translator(locale);
  const localDate = managementDate(locale);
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

  return <ManagementPage current="messages" locale={locale} slug={slug} title={t("مدیریت پیام‌ها", "Manage messages")}>
    {result === 'saved' && <p role="status"> {t("تغییر پیام ثبت شد.", "Message updated.")} </p>}
    {result === 'error' && <p role="alert"> {t("تغییر پیام انجام نشد.", "Could not update the message.")} </p>}
    {!page ? <p role="alert"> {t("بارگیری پیام‌ها انجام نشد.", "Could not load messages.")} <Link href={path}> {t("ابتدای فهرست", "First page")} </Link></p> : <>
      <p>{page.title}</p>
      {!page.items.length && <ManagementNotice> {t("پیامی در این صفحه نیست.", "There are no messages on this page.")} </ManagementNotice>}
      <div className="manage-content">{page.items.map(note => {
        const editable = page.status !== 'CLOSED' && note.moderationStatus === 'VISIBLE' && !note.removedByHostAt;
        return <article className="manage-section" key={note.id}>
          <h2><bdi>{note.author}</bdi></h2>
          <p><time dateTime={note.createdAt}>{localDate.format(new Date(note.createdAt))}</time>
            {' · '}{note.visibility === 'PUBLIC' ? t("عمومی", "Public") : t("خصوصی برای میزبان", "Private to the host")}
            {note.hiddenByHost && t(" · پنهان", " · Hidden")}{note.pinnedAt && t(" · سنجاق‌شده", " · Pinned")}{note.removedByHostAt && t(" · حذف‌شده", " · Deleted")}</p>
          {note.body && <blockquote dir="auto">{note.body}</blockquote>}
          {editable && <div className="manage-links">
            <form action={moderate.bind(null, note.id, note.hiddenByHost ? 'restore' : 'hide')}>
              <button className="button">{note.hiddenByHost ? t("بازگرداندن نمایش", "Restore visibility") : t("پنهان کردن", "Hide")}</button>
            </form>
            {note.visibility === 'PUBLIC' && !note.hiddenByHost && <form action={moderate.bind(null, note.id, note.pinnedAt ? 'unpin' : 'pin')}>
              <button className="button">{note.pinnedAt ? t("برداشتن سنجاق", "Unpin") : t("سنجاق کردن", "Pin")}</button>
            </form>}
            <details><summary> {t("حذف پیام", "Delete message")} </summary>
              <form action={moderate.bind(null, note.id, 'remove')}>
                <p> {t("پیام از نمایش خارج می‌شود. رکورد مشارکت و پرداخت حفظ می‌شوند.", "The message will be removed from view. Contribution and payment records are retained.")} </p>
                <label><input type="checkbox" name="confirmed" required /> {t("حذف پیام را تأیید می‌کنم", "I confirm deletion of this message")} </label>
                <button className="button"> {t("تأیید حذف پیام", "Confirm message deletion")} </button>
              </form>
            </details>
          </div>}
        </article>;
      })}</div>
      <ManagementPagination locale={locale} first={cursor ? path : undefined}
        next={page.nextCursor ? `${path}?cursor=${encodeURIComponent(page.nextCursor)}` : undefined} />
    </>}
  </ManagementPage>;
}
