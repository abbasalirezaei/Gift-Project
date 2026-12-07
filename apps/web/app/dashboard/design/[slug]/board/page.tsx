import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { BoardDocument } from '@gift/shared';
import { giftApi, type Celebration } from '../../../../data';
import { sessionHeaders } from '../../../../session';
import { BoardEditor, type BoardSaveResult, type BoardRecord } from './board-editor';
import styles from './board-editor.module.css';

export const metadata = { title: 'ویرایشگر برد | هم‌هدیه', robots: { index: false } };

export default async function BoardEditorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const encoded = encodeURIComponent(slug);
  const endpoint = `owner/celebrations/${encoded}`;
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');

  const [detail, board] = await Promise.all([
    giftApi(endpoint, { headers }).catch(() => null),
    giftApi(`${endpoint}/board`, { headers }).catch(() => null),
  ]);
  if (detail?.status === 401 || board?.status === 401) redirect('/login');
  if (detail?.status === 404 || board?.status === 404) notFound();

  async function save(document: BoardDocument, version: number): Promise<BoardSaveResult> {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) return { status: 'error', message: 'برای ذخیرهٔ برد دوباره وارد حساب شوید.' };
    const response = await giftApi(`${endpoint}/board/edit`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ version, command: { action: 'save', document } }),
    }).catch(() => null);
    if (response?.ok) return { status: 'saved', ...(await response.json() as BoardRecord) };
    if (response?.status === 409) return { status: 'conflict' };
    if (response?.status === 400) return { status: 'error', message: 'محتوای برد معتبر نیست.' };
    if (response?.status === 401) return { status: 'error', message: 'برای ذخیرهٔ برد دوباره وارد حساب شوید.' };
    if (response?.status === 404) return { status: 'error', message: 'این برد دیگر قابل ویرایش نیست.' };
    return { status: 'error', message: 'ذخیرهٔ برد انجام نشد. دوباره تلاش کنید.' };
  }

  const celebration = detail?.ok ? await detail.json() as Celebration & { status?: string } : null;
  const initial = board?.ok ? await board.json() as BoardRecord : null;
  return <main className={styles.page} dir="rtl">
    <nav className={styles.links} aria-label="ناوبری ویرایشگر برد">
      <Link className="text-link" href={`/dashboard/design/${encoded}`}>بازگشت به ویرایش طرح</Link>
      <Link className="text-link" href={`/dashboard/preview/${encoded}`}>پیش‌نمایش و انتشار</Link>
      <Link className="text-link" href={`/dashboard/manage/${encoded}/messages`}>مدیریت پیام‌های مشارکت‌کنندگان</Link>
    </nav>
    <header className={styles.header}>
      <h1>ویرایشگر برد</h1>
      {celebration && <p dir="auto">{celebration.title}</p>}
    </header>
    {celebration && initial
      ? <BoardEditor initial={initial} title={celebration.title} description={celebration.description}
        readOnly={celebration.status === 'CLOSED'} saveAction={save} />
      : <p role="alert">بارگیری برد انجام نشد. صفحه را دوباره بارگیری کنید.</p>}
  </main>;
}
