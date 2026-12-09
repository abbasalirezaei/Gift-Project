import '../../studio.css';
import { WorkspaceNav } from '../../../workspace-nav';
import { browserLanguage, interfaceLanguage } from '../../../../interface-language';
import { translator } from '../../../../account/language';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { BoardDocument } from '@gift/shared';
import { giftApi, type Celebration } from '../../../../data';
import { sessionHeaders } from '../../../../session';
import { BoardEditor, type BoardSaveResult, type BoardRecord } from './board-editor';
import { readAvailableDesignAssets } from '../../asset-availability';
import styles from './board-editor.module.css';

export async function generateMetadata() {
  const headers = await sessionHeaders();
  const t = translator(headers ? await interfaceLanguage(headers) : await browserLanguage());
  return { title: t('ویرایشگر برد | هم‌هدیه', 'Board editor | Hamhediyeh'), robots: { index: false } };
}

export default async function BoardEditorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const encoded = encodeURIComponent(slug);
  const endpoint = `owner/celebrations/${encoded}`;
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');

  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const [detail, board, availableAssets] = await Promise.all([
    giftApi(endpoint, { headers }).catch(() => null),
    giftApi(`${endpoint}/board`, { headers }).catch(() => null),
    readAvailableDesignAssets(headers),
  ]);
  if (detail?.status === 401 || board?.status === 401) redirect('/login');
  if (detail?.status === 404 || board?.status === 404) notFound();

  async function save(document: BoardDocument, version: number): Promise<BoardSaveResult> {
    'use server';
    const t = translator(locale);
    const headers = await sessionHeaders();
    if (!headers) return { status: 'error', message: t("برای ذخیرهٔ برد دوباره وارد حساب شوید.", "Sign in again to save the board.") };
    const response = await giftApi(`${endpoint}/board/edit`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ version, command: { action: 'save', document } }),
    }).catch(() => null);
    if (response?.ok) return { status: 'saved', ...(await response.json() as BoardRecord) };
    if (response?.status === 409) return { status: 'conflict' };
    if (response?.status === 400) return { status: 'error', message: t("محتوای برد معتبر نیست.", "The board content is invalid.") };
    if (response?.status === 401) return { status: 'error', message: t("برای ذخیرهٔ برد دوباره وارد حساب شوید.", "Sign in again to save the board.") };
    if (response?.status === 404) return { status: 'error', message: t("این برد دیگر قابل ویرایش نیست.", "This board can no longer be edited.") };
    return { status: 'error', message: t("ذخیرهٔ برد انجام نشد. دوباره تلاش کنید.", "Could not save the board. Try again.") };
  }

  const celebration = detail?.ok ? await detail.json() as Celebration & { status?: string } : null;
  const initial = board?.ok ? await board.json() as BoardRecord : null;
  return <main className={styles.page} lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <WorkspaceNav locale={locale} />
    <nav className={styles.links + " studio-navigation"} aria-label={t("ناوبری ویرایشگر برد", "Board editor navigation")}>
      <Link className="text-link" href={`/dashboard/design/${encoded}`}> {t("بازگشت به ویرایش طرح", "Back to design")} </Link>
      <Link className="text-link" href={`/dashboard/preview/${encoded}`}> {t("پیش‌نمایش و انتشار", "Preview and publish")} </Link>
      <Link className="text-link" href={`/dashboard/manage/${encoded}/messages`}> {t("مدیریت پیام‌های مشارکت‌کنندگان", "Manage participant messages")} </Link>
    </nav>
    <header className={styles.header}>
      <h1> {t("ویرایشگر برد", "Board editor")} </h1>
      {celebration && <p dir="auto">{celebration.title}</p>}
    </header>
    {celebration && initial
      ? <BoardEditor locale={locale} initial={initial} title={celebration.title} description={celebration.description}
        availableAssets={availableAssets} readOnly={celebration.status === 'CLOSED'} saveAction={save} />
      : <p role="alert"> {t("بارگیری برد انجام نشد. صفحه را دوباره بارگیری کنید.", "Could not load the board. Reload the page to try again.")} </p>}
  </main>;
}
