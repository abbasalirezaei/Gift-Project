import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { CardDocument } from '@gift/shared';
import { giftApi, type Celebration } from '../../../../data';
import { sessionHeaders } from '../../../../session';
import { CardEditor, type CardSaveResult } from './card-editor';
import './card-editor.css';

export const metadata = { title: 'ویرایشگر کارت | هم‌هدیه', robots: { index: false } };

type CardRecord = {
  version: number;
  document: CardDocument;
  legacy: Pick<Celebration, 'cardTheme' | 'appearance'>;
};

export default async function CardEditorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const encoded = encodeURIComponent(slug);
  const endpoint = `owner/celebrations/${encoded}`;
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');

  const [detail, card] = await Promise.all([
    giftApi(endpoint, { headers }).catch(() => null),
    giftApi(`${endpoint}/card`, { headers }).catch(() => null),
  ]);
  if (detail?.status === 401 || card?.status === 401) redirect('/login');
  if (detail?.status === 404 || card?.status === 404) notFound();

  async function save(document: CardDocument, version: number): Promise<CardSaveResult> {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) return { status: 'error', message: 'برای ذخیرهٔ کارت دوباره وارد حساب شوید.' };
    const response = await giftApi(`${endpoint}/card/edit`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ version, command: { action: 'save', document } }),
    }).catch(() => null);
    if (response?.ok) {
      const saved = await response.json() as Pick<CardRecord, 'version' | 'document'>;
      return { status: 'saved', ...saved };
    }
    if (response?.status === 409) return { status: 'conflict' };
    if (response?.status === 400) return { status: 'error', message: 'تنظیمات متن یا صفحه معتبر نیست.' };
    if (response?.status === 401) return { status: 'error', message: 'برای ذخیرهٔ کارت دوباره وارد حساب شوید.' };
    if (response?.status === 404) return { status: 'error', message: 'این کارت دیگر قابل ویرایش نیست.' };
    return { status: 'error', message: 'ذخیرهٔ کارت انجام نشد. دوباره تلاش کنید.' };
  }

  const record = detail?.ok ? await detail.json() as Celebration & { status?: string } : null;
  const initial = card?.ok ? await card.json() as CardRecord : null;
  return <main className="card-studio" dir="rtl">
    <nav className="card-studio-nav" aria-label="ناوبری ویرایشگر کارت">
      <Link className="text-link" href={`/dashboard/design/${encoded}`}>بازگشت به ویرایش طرح</Link>
      <Link className="text-link" href={`/dashboard/preview/${encoded}`}>پیش‌نمایش و انتشار</Link>
      <Link className="text-link" href={`/dashboard/manage/${encoded}`}>مدیریت جشن</Link>
    </nav>
    <header className="card-studio-header">
      <h1>ویرایشگر کارت</h1>
      {record && <p dir="auto">{record.title}</p>}
    </header>
    {record && initial
      ? <CardEditor initial={initial} celebration={{ ...record, ...initial.legacy }} readOnly={record.status === 'CLOSED'} saveAction={save} />
      : <p role="alert">بارگیری کارت انجام نشد. صفحه را دوباره بارگیری کنید.</p>}
  </main>;
}
