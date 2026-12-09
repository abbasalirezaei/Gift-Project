'use client';

import { useEffect, useRef, useState } from 'react';
import { messageColors, messageFonts, messageStyle } from '@gift/shared';
import type { Celebration, CelebrationMessagePage } from '../../../data';
import { CelebrationCard } from '../../../celebrations/card';
import { DesignViewer } from '../../../celebrations/design-viewer';
import { BoardPresentation } from '../../../celebrations/board-presentation';
import { CardPagePresentation } from '../../../celebrations/card-page-presentation';
import { mediaImageUrl } from '../../../media/urls';
import { translator } from '../../../account/language';
import { formatCreationAmount } from '../../../create/quote';
import { Modal } from '../../../ui';

type Audience = 'host' | 'recipient';
type Message = CelebrationMessagePage['items'][number];
const number = new Intl.NumberFormat('fa-IR');

function Card({ item }: { item: Celebration }) {
  return <CelebrationCard mode={item.displayMode === 'BOARD' ? 'board' : 'cover'} theme={item.cardTheme}
    title={item.title} description={item.description} beneficiary={item.beneficiary?.displayName} appearance={item.appearance} />;
}

function Gifts({ item }: { item: Celebration }) {
  if (!item.gifts) return null;
  const { goal, total, currency, recent } = item.gifts;
  if (goal === null && total === null && !recent.length) return null;
  return (
    <div className="manage-preview-gifts">
      <h3>هدیهٔ گروهی</h3>
      {goal !== null && <p>هدف جمع‌آوری <bdi>{formatCreationAmount(goal, currency)}</bdi></p>}
      {total !== null && <p>مجموع هدیه‌ها <bdi>{formatCreationAmount(total, currency)}</bdi></p>}
      {recent.length > 0 && <details><summary>مبالغ آخرین مشارکت‌ها</summary>
        <ul>{recent.map(({ id, amount }) => <li key={id}><bdi>{formatCreationAmount(amount, currency)}</bdi></li>)}</ul>
      </details>}
    </div>
  );
}

export function PanelPreview({ host, recipient, loadMore, locale }: {
  host: Celebration;
  recipient: Celebration;
  locale: string;
  loadMore: (audience: Audience, cursor: string) => Promise<CelebrationMessagePage | null>;
}) {
  const [audience, setAudience] = useState<Audience>('host');
  const [slideshow, setSlideshow] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState<Partial<Record<Audience, CelebrationMessagePage>>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [printNotes, setPrintNotes] = useState<Message[] | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const exportPending = useRef(false);
  const t = translator(locale);
  const pendingRef = useRef(false);
  const record = audience === 'host' ? host : recipient;
  const page = loaded[audience] ?? record.messagePage;
  const notes = page?.items ?? [];
  const nextCursor = page?.nextCursor;
  const active = notes[index];
  const displayedTitle = record.appearance?.title || record.title;

  useEffect(() => {
    if (!playing || !slideshow || notes.length < 2) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % notes.length), 4500);
    return () => window.clearInterval(timer);
  }, [playing, slideshow, notes.length]);

  useEffect(() => {
    if (printNotes === null) return;
    let active = true;
    const reset = () => {
      exportPending.current = false;
      setPrintNotes(null);
    };
    window.addEventListener('afterprint', reset, { once: true });
    const images = Array.from(printRef.current?.querySelectorAll('img') ?? []);
    let timer: number;
    const deadline = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error('Print assets did not load')), 10_000);
    });
    void Promise.race([Promise.all([document.fonts.ready, ...images.map(image => image.decode())]), deadline])
      .then(() => { if (active) window.print(); })
      .catch(() => {
        if (!active) return;
        reset();
        setExportError(translator(locale)('تصاویر یا فونت‌های نسخهٔ یادگاری آماده نشدند. دوباره تلاش کنید.',
          'Keepsake images or fonts could not be prepared. Try again.'));
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', reset);
    };
  }, [printNotes, locale]);

  function selectAudience(next: Audience) {
    setAudience(next);
    setError('');
    setIndex(0);
  }

  async function getMore() {
    if (!nextCursor || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError('');
    try {
      const added = await loadMore(audience, nextCursor);
      if (!added) throw new Error();
      const items = [...new Map([...notes, ...added.items].map((note) => [note.id, note])).values()];
      setLoaded((current) => ({ ...current, [audience]: { items, nextCursor: added.nextCursor === nextCursor ? null : added.nextCursor } }));
    } catch {
      setError('پیام‌های بیشتر دریافت نشد. دوباره تلاش کنید.');
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  async function printRecipientView() {
    if (exportPending.current) return;
    exportPending.current = true;
    setExporting(true);
    setExportError('');
    try {
      const initial = loaded.recipient ?? recipient.messagePage;
      const all = new Map(initial?.items.map((note) => [note.id, note]));
      let cursor = initial?.nextCursor;
      const visited = new Set<string>();
      while (cursor) {
        if (visited.has(cursor)) throw new Error('Repeated export cursor');
        visited.add(cursor);
        const result = await loadMore('recipient', cursor);
        if (!result) throw new Error('Unreadable export page');
        for (const note of result.items) all.set(note.id, note);
        cursor = result.nextCursor;
      }
      setPrintNotes([...all.values()]);
    } catch {
      exportPending.current = false;
      setExportError(t('همهٔ پیام‌های گیرنده دریافت نشد. دوباره تلاش کنید.', 'Could not load all recipient messages. Try again.'));
    } finally {
      setExporting(false);
    }
  }

  const noteCard = ({ id, author, body, color, font, mediaId, isSignature }: Message, includeMedia = false) => {
    const style = messageStyle(color, font);
    return <blockquote key={id}>
      <p dir="auto" style={style ? { color: messageColors[style.color], fontFamily: messageFonts[style.font] } : undefined}>{body}</p>
      {includeMedia && mediaId && <img src={mediaImageUrl(mediaId, recipient.slug)}
        alt={t('پیوست پیام', 'Message attachment')} referrerPolicy="no-referrer" />}
      <footer>{includeMedia && isSignature && t('امضا · ', 'Signature · ')}<bdi>{author}</bdi></footer>
    </blockquote>;
  };
  return (
    <>
      <section className="manage-section manage-screen" id="preview" aria-labelledby="manage-preview-title">
        <div className="manage-section-heading">
          <h2 id="manage-preview-title">پیش‌نمایش جشن</h2>
          <div className="manage-toggle" role="group" aria-label="انتخاب بیننده">
            <button type="button" aria-pressed={audience === 'host'} onClick={() => selectAudience('host')}>نمای مدیریت</button>
            <button type="button" aria-pressed={audience === 'recipient'} onClick={() => selectAudience('recipient')}>نمای گیرنده</button>
          </div>
        </div>
        {audience === 'host' && record.gifts?.total != null && <dl className="manage-stats">
          <div><dt>مجموع هدیه‌ها</dt><dd><bdi>{formatCreationAmount(record.gifts.total, record.gifts.currency)}</bdi></dd></div>
        </dl>}
        <DesignViewer key={audience} compact celebration={{ ...record, messagePage: { items: notes, nextCursor: null } }} />
        <Gifts item={record} />
      </section>
      <section className="manage-section manage-screen" id="messages" aria-labelledby="manage-messages-title">
        <div className="manage-section-heading"><h2 id="manage-messages-title">پیام‌ها</h2>
          <div className="manage-toggle">
            <button type="button" disabled={!notes.length} onClick={() => { setIndex(0); setSlideshow(true); }}>نمایش اسلایدی</button>
            <button type="button" disabled={exporting || printNotes !== null} onClick={printRecipientView}>
              {exporting || printNotes !== null ? t('در حال آماده‌سازی…', 'Preparing…') : t('چاپ یا ذخیرهٔ PDF نمای گیرنده', 'Print or save recipient PDF')}
            </button>
          </div>
        </div>
        {notes.length ? <div className="manage-messages">{notes.map(note => noteCard(note))}</div> : <p className="manage-empty">پیامی برای نمایش وجود ندارد.</p>}
        {nextCursor && <button className="manage-more" type="button" disabled={pending} onClick={getMore}>{pending ? 'در حال بارگذاری…' : 'پیام‌های بیشتر'}</button>}
        {error && <p role="alert">{error}</p>}
        {exportError && <p role="alert">{exportError}</p>}
      </section>
      {printNotes !== null && <div className="manage-print" ref={printRef} aria-hidden="true">
        <h1 dir="auto">{recipient.appearance?.title || recipient.title}</h1>
        {recipient.publishedDesign?.kind === 'CARD'
          ? recipient.publishedDesign.document.pages.map((page, index) => <div className="manage-print-card" key={page.id}>
            <CardPagePresentation page={page} celebration={recipient} preview={false}
              cover={index === 0 ? <Card item={recipient} /> : undefined} />
          </div>)
          : recipient.publishedDesign?.kind === 'BOARD'
            ? <BoardPresentation document={recipient.publishedDesign.document} title={recipient.title}
              description={recipient.description} locale={locale} />
            : <Card item={recipient} />}
        {recipient.coverId && <img className="manage-print-cover" src={mediaImageUrl(recipient.coverId, recipient.slug)}
          alt={t('تصویر جلد جشن', 'Celebration cover')} referrerPolicy="no-referrer" />}
        {printNotes.length > 0 && <section><h2>{t('پیام‌ها', 'Messages')}</h2>
          <div className="manage-messages">{printNotes.map(note => noteCard(note, true))}</div>
        </section>}
      </div>}
      <Modal open={slideshow} title="نمایش اسلایدی پیام‌ها" onOpenChange={(open) => { setSlideshow(open); if (!open) setPlaying(false); }}>
        {slideshow && active && <div className="manage-slide">
          {noteCard(active)}
          <p role="status">پیام {number.format(index + 1)} از {number.format(notes.length)}</p>
          <div className="manage-toggle">
            <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>قبلی</button>
            <button type="button" disabled={index + 1 === notes.length} onClick={() => setIndex(index + 1)}>بعدی</button>
            <button type="button" disabled={notes.length < 2} onClick={() => setPlaying(!playing)}>{playing ? 'توقف نمایش خودکار' : 'پخش خودکار'}</button>
          </div>
        </div>}
      </Modal>
    </>
  );
}
