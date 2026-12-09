import { browserLanguage } from '../../../interface-language';
import { translator } from '../../../account/language';
import '../../../celebrations/card.css';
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
  const locale = await browserLanguage();
  const t = translator(locale);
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
  return <main className="celebration-page" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <nav className="celebration-nav" aria-label={t("ناوبری جشن", "Celebration navigation")}><Link href={base}>{t("بازگشت به کارت یا برد", "Back to the celebration")}</Link></nav>
    <h1>{t("دیوار پیام‌ها", "Message wall")}</h1>
    {!page && <p className="participant-notice" role="status">{t("بارگیری پیام‌ها ممکن نشد.", "Could not load messages.")} <Link href={`${base}/wall`}>{t("بازگشت به ابتدای دیوار", "Back to the first page")}</Link></p>}
    {page && !page.items.length && <p>{t("در این صفحه پیام عمومی وجود ندارد.", "There are no public messages on this page.")}</p>}
    {notes.map(note => {
      const style = messageStyle(note.color, note.font);
      return <Card key={note.id}>
        {pins.has(note.id) && <p>{t("سنجاق‌شده", "Pinned")}</p>}
        <figure>
          <figcaption>{note.isSignature && t("امضا · ", "Signature · ")}<bdi>{note.author}</bdi></figcaption>
          {note.body && <blockquote dir="auto" style={{
            color: style ? messageColors[style.color] : undefined,
            fontFamily: style ? messageFonts[style.font] : undefined,
            whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
          }}>{note.body}</blockquote>}
          {note.mediaId && <img src={mediaImageUrl(note.mediaId, slug)} alt={t("تصویر پیوست پیام", "Message attachment")} loading="lazy" style={{ maxWidth: '100%', maxHeight: '16rem', objectFit: 'contain' }} />}
        </figure>
        {active && <ReportForm slug={slug} id={note.id} />}
      </Card>;
    })}
    {!!page?.items.length && !active && <p><Link href="/login">{t("برای گزارش محتوا وارد حساب شوید", "Sign in to report content")}</Link></p>}
    {cursor && <Link href={`${base}/wall`}>{t("ابتدای دیوار", "First page")}</Link>}
    {page?.nextCursor && <Link href={`${base}/wall?cursor=${encodeURIComponent(page.nextCursor)}`}>{t("صفحهٔ بعد", "Next page")}</Link>}
  </main>;
}
