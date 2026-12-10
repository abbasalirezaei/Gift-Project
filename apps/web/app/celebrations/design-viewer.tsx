'use client';

import { translator } from '../account/language';
import { useInterfaceLanguage } from '../interface-language-context';

import { useLayoutEffect, useRef, useState } from 'react';
import { messageColors, messageFonts, messageStyle, type CardPage } from '@gift/shared';
import type { Celebration, CelebrationDesignDocument, CelebrationMessagePage } from '../data';
import { Modal } from '../ui';
import { mediaImageUrl } from '../media/urls';
import { useRecipientMedia } from '../media/recipient-media';
import { CelebrationCard } from './card';
import { appearanceBackground } from './appearance';
import { BoardPresentation } from './board-presentation';
import { CardPagePresentation } from './card-page-presentation';
import './design-viewer.css';

type Note = CelebrationMessagePage['items'][number];
type ReaderPage = { kind: 'cover' | 'inside' | 'back' } | { kind: 'messages'; notes: Note[] } | { kind: 'design'; page: CardPage; lead: boolean };
const notesPerPage = 2;

function buildSpreads(notes: Note[], design?: CelebrationDesignDocument | null): ReaderPage[][] {
  const pages: ReaderPage[] = design?.kind === 'CARD'
    ? design.document.pages.map((page, index) => ({ kind: 'design', page, lead: index === 0 }))
    : [{ kind: 'cover' }];
  const cover = pages.shift() ?? { kind: 'cover' as const };
  pages.unshift({ kind: 'inside' });
  for (let index = 0; index < notes.length; index += notesPerPage) {
    pages.push({ kind: 'messages', notes: notes.slice(index, index + notesPerPage) });
  }
  if (!notes.length) pages.push({ kind: 'messages', notes: [] });
  const spreads = [[cover]];
  for (let index = 0; index < pages.length; index += 2) spreads.push(pages.slice(index, index + 2));
  spreads.push([{ kind: 'back' }]);
  return spreads;
}

function MessageNote({ note, slug }: { note: Note; slug: string }) {
  const t = translator(useInterfaceLanguage());
  const recipientMedia = useRecipientMedia();
  const style = messageStyle(note.color, note.font);
  return (
    <figure className="viewer-note" style={style ? { color: messageColors[style.color], fontFamily: messageFonts[style.font] } : undefined}>
      {note.body && <blockquote dir="auto">{note.body}</blockquote>}
      {note.mediaId && <img src={recipientMedia ? recipientMedia + encodeURIComponent(note.mediaId) : mediaImageUrl(note.mediaId, slug)} alt={t("تصویر پیوست پیام", "Message attachment")} loading="lazy" referrerPolicy="no-referrer" style={{ maxWidth: '100%', maxHeight: '16rem', objectFit: 'contain' }} />}
      <figcaption>{note.isSignature && t("امضا · ", "Signature · ")}<bdi>{note.author}</bdi></figcaption>
    </figure>
  );
}

function Cover({ celebration }: { celebration: Celebration }) {
  return <><CelebrationCard
    theme={celebration.cardTheme}
    title={celebration.title}
    description={celebration.description}
    beneficiary={celebration.beneficiary?.displayName}
    appearance={celebration.appearance}
  />
    <CoverImage celebration={celebration} />
  </>;
}

function CoverImage({ celebration }: { celebration: Celebration }) {
  const t = translator(useInterfaceLanguage());
  const recipientMedia = useRecipientMedia();
  return celebration.coverId && <img src={recipientMedia ? recipientMedia + encodeURIComponent(celebration.coverId) : mediaImageUrl(celebration.coverId, celebration.slug)} alt={t("تصویر جلد جشن", "Celebration cover")} referrerPolicy="no-referrer"
    style={{ maxWidth: '100%', maxHeight: '20rem', objectFit: 'contain' }} />;
}

function CardReader({ celebration, pages, page, onPageChange, preview }: {
  celebration: Celebration;
  pages: ReaderPage[][];
  page: number;
  onPageChange: (page: number) => void;
  preview: boolean;
}) {
  const locale = useInterfaceLanguage();
  const t = translator(locale);
  const number = new Intl.NumberFormat(locale);
  const viewportRef = useRef<HTMLDivElement>(null);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const activePage = viewport?.children.item(page);
    if (!viewport || !(activePage instanceof HTMLElement)) return;

    function alignPage() {
      if (!viewport || !(activePage instanceof HTMLElement) || !viewport.clientWidth) return;
      const edge = getComputedStyle(viewport).direction === 'rtl' ? 'right' : 'left';
      viewport.scrollLeft += activePage.getBoundingClientRect()[edge] - viewport.getBoundingClientRect()[edge];
    }

    let width = viewport.clientWidth;
    function fitPage() {
      if (!viewport || !(activePage instanceof HTMLElement) || !viewport.clientWidth) return;
      if (width !== viewport.clientWidth) {
        width = viewport.clientWidth;
        alignPage();
      }
      viewport.style.blockSize = `${Math.ceil(activePage.getBoundingClientRect().height)}px`;
    }

    alignPage();
    fitPage();
    const observer = new ResizeObserver(fitPage);
    observer.observe(activePage);
    return () => {
      observer.disconnect();
      clearTimeout(scrollTimer.current);
    };
  }, [page, pages.length]);

  function updatePageAfterScroll() {
    clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      const viewport = viewportRef.current;
      if (!viewport || !viewport.clientWidth) return;
      const index = Math.round(Math.abs(viewport.scrollLeft) / viewport.clientWidth);
      onPageChange(Math.min(pages.length - 1, index));
    }, 130);
  }

  const pageLabel = page === 0 ? t('جلد کارت', 'Front cover') : page === pages.length - 1
    ? t('پشت جلد', 'Back cover')
    : t(`داخل کارت · ${number.format(page)} از ${number.format(pages.length - 2)}`, `Inside · ${page} of ${pages.length - 2}`);

  return (
    <div className="viewer-reader">
      <div className="viewer-pages" aria-label={t("صفحه‌های کارت", "Card pages")} ref={viewportRef} onScroll={updatePageAfterScroll}>
        {pages.map((spread, index) => (
          <div className="viewer-page" key={index} aria-hidden={page !== index} inert={page !== index}
            data-spread={index > 0 && index < pages.length - 1}>
            {spread.map((item, leaf) => <div className="viewer-leaf" data-kind={item.kind} key={leaf}>
            {item.kind === 'cover' && <Cover celebration={celebration} />}
            {item.kind === 'inside' && <section className="viewer-inside">
              {(celebration.appearance?.recipient || celebration.beneficiary?.displayName) &&
                <p>{t('برای', 'For')} <bdi>{celebration.appearance?.recipient || celebration.beneficiary?.displayName}</bdi></p>}
              <h2 dir="auto">{celebration.appearance?.title || celebration.title}</h2>
              {(celebration.appearance?.dedication || celebration.description) &&
                <p dir="auto">{celebration.appearance?.dedication || celebration.description}</p>}
              {celebration.appearance?.sender && <p>{t('از طرف', 'From')} <bdi>{celebration.appearance.sender}</bdi></p>}
            </section>}
            {item.kind === 'design' && <>
              <CardPagePresentation page={item.page} celebration={celebration} preview={preview}
                cover={item.lead ? <Cover celebration={{ ...celebration, coverId: null }} /> : undefined} />
              {item.lead && <CoverImage celebration={celebration} />}
            </>}
            {item.kind === 'messages' && (
              <section className="viewer-page-paper" aria-label={t("پیام‌های کارت", "Card messages")}>
                <h2> {t("پیام‌های کارت", "Card messages")} </h2>
                {item.notes.length ? item.notes.map((note) => <MessageNote key={note.id} note={note} slug={celebration.slug} />) :
                  <p className="viewer-empty"> {t("هنوز پیامی برای نمایش نیست.", "There are no messages yet.")} </p>}
              </section>
            )}
            {item.kind === 'back' && (
              <div className="viewer-back">
                <span>هم‌هدیه</span>
                <p> {t("پایان کارت", "End of card")} </p>
              </div>
            )}
            </div>)}
          </div>
        ))}
      </div>
      <div className="viewer-controls">
        <button type="button" onClick={() => onPageChange(page - 1)} disabled={page === 0}> {t("صفحهٔ قبل", "Previous page")} </button>
        <label className="viewer-scrubber">
          <span role="status">{pageLabel}</span>
          <input type="range" min={0} max={pages.length - 1} value={page} aria-label={t("رفتن به صفحهٔ کارت", "Go to card page")}
            aria-valuetext={pageLabel} onChange={(event) => onPageChange(Number(event.currentTarget.value))} />
        </label>
        <button type="button" onClick={() => onPageChange(page + 1)} disabled={page === pages.length - 1}> {t("صفحهٔ بعد", "Next page")} </button>
      </div>
    </div>
  );
}

function Board({ celebration, design, notes, compact, preview }: {
  celebration: Celebration; design?: CelebrationDesignDocument | null; notes: Note[]; compact: boolean; preview: boolean;
}) {
  const locale = useInterfaceLanguage();
  const t = translator(locale);
  const beneficiary = celebration.beneficiary?.displayName;
  return (
    <div className="viewer-board" dir="rtl" style={appearanceBackground(celebration.cardTheme, 'board', celebration.appearance)}>
      {design?.kind === 'BOARD' ? <BoardPresentation locale={locale} document={design.document} title={celebration.title}
        description={celebration.description} preview={preview} />
        : celebration.appearance ? <CelebrationCard mode="board" onBoard theme={celebration.cardTheme} title={celebration.title}
        beneficiary={beneficiary} description={celebration.description} appearance={celebration.appearance} />
        : (compact || beneficiary || celebration.description) && (
        <div className="viewer-board-cover">
          {compact && <strong>{celebration.title}</strong>}
          {beneficiary && <p> {t("برای", "For")} <bdi>{beneficiary}</bdi></p>}
          {celebration.description && <p dir="auto">{celebration.description}</p>}
        </div>
      )}
      {notes.length ? (
        <ul className="viewer-board-notes" aria-label={t("پیام‌های برد", "Board messages")}>
          {notes.map((note) => <li key={note.id}><MessageNote note={note} slug={celebration.slug} /></li>)}
        </ul>
      ) : <p className="viewer-empty"> {t("هنوز پیامی برای نمایش روی برد نیست.", "There are no board messages yet.")} </p>}
    </div>
  );
}

export function DesignViewer({ celebration, draftDesign, loadMore, compact = false, bookPreview = false }: {
  celebration: Celebration;
  draftDesign?: CelebrationDesignDocument | null;
  loadMore?: (cursor: string) => Promise<CelebrationMessagePage | null>;
  compact?: boolean;
  bookPreview?: boolean;
}) {
  const t = translator(useInterfaceLanguage());
  const initialCursor = celebration.messagePage?.nextCursor ?? null;
  const [loaded, setLoaded] = useState<CelebrationMessagePage | null>(null);
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const loading = useRef(false);
  const notes = [...new Map([...(celebration.messagePage?.items ?? []), ...(loaded?.items ?? [])].map((note) => [note.id, note])).values()];
  const cursor = loaded ? loaded.nextCursor : initialCursor;
  const design = draftDesign ?? celebration.publishedDesign;
  const preview = draftDesign != null;
  const pages = buildSpreads(notes, design);
  const activePage = Math.min(page, pages.length - 1);
  const isBoard = celebration.displayMode === 'BOARD';

  async function appendMessages() {
    if (!loadMore || !cursor || loading.current) return;
    loading.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await loadMore(cursor);
      if (!result) throw new Error('Message page unavailable');
      setLoaded((previous) => ({
        items: [...(previous?.items ?? []), ...result.items],
        nextCursor: result.nextCursor === cursor ? null : result.nextCursor,
      }));
    } catch {
      setError(t("بارگذاری پیام‌های بیشتر انجام نشد. دوباره تلاش کنید.", "Could not load more messages. Try again."));
    } finally {
      loading.current = false;
      setBusy(false);
    }
  }

  function renderContent() {
    return (
      <>
        {isBoard ? <Board celebration={celebration} design={design} notes={notes} compact={compact} preview={preview} /> :
          compact && !bookPreview && !notes.length && !design ? <Cover celebration={celebration} /> :
          <CardReader celebration={celebration} pages={pages} page={activePage} onPageChange={setPage} preview={preview} />}
        {loadMore && cursor && (
          <div className="viewer-more">
            <button type="button" onClick={appendMessages} disabled={busy}>{busy ? t("در حال بارگذاری…", "Loading…") : t("پیام‌های بیشتر", "More messages")}</button>
            {error && <p role="alert">{error}</p>}
          </div>
        )}
      </>
    );
  }

  return (
    <section className="design-viewer" aria-label={isBoard ? t("نمای برد", "Board view") : t("نمای کارت", "Card view")}>
      {!compact && (
        <div className="viewer-heading">
          <h1 dir="auto">{celebration.appearance?.title || celebration.title}</h1>
          <button type="button" onClick={() => setExpanded(true)}> {t("نمایش تمام‌صفحه", "Full screen")} </button>
        </div>
      )}
      {renderContent()}
      {!compact && (
        <Modal className="design-viewer-modal" title={celebration.appearance?.title || celebration.title}
          open={expanded} onOpenChange={setExpanded}>
          {expanded && <div className="design-viewer">{renderContent()}</div>}
        </Modal>
      )}
    </section>
  );
}
