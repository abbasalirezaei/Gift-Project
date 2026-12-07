import Link from 'next/link';
import { notFound } from 'next/navigation';
import { messageColors, messageFonts, messageStyle } from '@gift/shared';
import { giftApi, type CelebrationMessagePage } from '../../../data';
import { hasActiveSession } from '../../../session';
import { Card } from '../../../ui';
import { ReportForm } from './report-form';
import { mediaImageUrl } from '../../../media/urls';

export default async function WallPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ cursor?: string }>;
}) {
  const { slug } = await params;
  const { cursor } = await searchParams;
  const base = `/c/${encodeURIComponent(slug)}`;
  const query = typeof cursor === 'string' ? `?cursor=${encodeURIComponent(cursor)}` : '';
  const response = await giftApi(`celebrations/${encodeURIComponent(slug)}/wall${query}`).catch(() => null);
  if (response?.status === 404) notFound();
  const page = response?.ok ? await response.json() as CelebrationMessagePage & { pinned?: CelebrationMessagePage['items'] } : null;
  const pins = new Set(page?.pinned?.map(note => note.id));
  const notes = [...new Map([...(page?.pinned ?? []), ...(page?.items ?? [])].map(note => [note.id, note])).values()];
  const active = notes.length ? await hasActiveSession() : false;
  return <main className="celebration-page">
    <nav className="celebration-nav" aria-label="ناوبری جشن"><Link href={base}>بازگشت به کارت یا برد</Link></nav>
    <h1>دیوار پیام‌ها</h1>
    {!page && <p role="status">بارگیری پیام‌ها ممکن نشد. <Link href={`${base}/wall`}>بازگشت به ابتدای دیوار</Link></p>}
    {page && !page.items.length && <p>در این صفحه پیام عمومی وجود ندارد.</p>}
    {notes.map(note => {
      const style = messageStyle(note.color, note.font);
      return <Card key={note.id}>
        {pins.has(note.id) && <p>سنجاق‌شده</p>}
        <figure>
          <figcaption>{note.isSignature && 'امضا · '}<bdi>{note.author}</bdi></figcaption>
          {note.body && <blockquote dir="auto" style={{
            color: style ? messageColors[style.color] : undefined,
            fontFamily: style ? messageFonts[style.font] : undefined,
            whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
          }}>{note.body}</blockquote>}
          {note.mediaId && <img src={mediaImageUrl(note.mediaId, slug)} alt="تصویر پیوست پیام" loading="lazy" style={{ maxWidth: '100%', maxHeight: '16rem', objectFit: 'contain' }} />}
        </figure>
        {active && <ReportForm slug={slug} id={note.id} />}
      </Card>;
    })}
    {!!page?.items.length && !active && <p><Link href="/login">برای گزارش محتوا وارد حساب شوید</Link></p>}
    {cursor && <Link href={`${base}/wall`}>ابتدای دیوار</Link>}
    {page?.nextCursor && <Link href={`${base}/wall?cursor=${encodeURIComponent(page.nextCursor)}`}>صفحهٔ بعد</Link>}
  </main>;
}
