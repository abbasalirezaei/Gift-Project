import '../../studio.css';
import { WorkspaceNav } from '../../../workspace-nav';
import { browserLanguage, interfaceLanguage } from '../../../../interface-language';
import { translator } from '../../../../account/language';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { CardDocument } from '@gift/shared';
import { giftApi, type Celebration } from '../../../../data';
import { sessionHeaders } from '../../../../session';
import { CardEditor, type CardSaveResult } from './card-editor';
import { readAvailableDesignAssets } from '../../asset-availability';
import './card-editor.css';

export async function generateMetadata() {
  const headers = await sessionHeaders();
  const t = translator(headers ? await interfaceLanguage(headers) : await browserLanguage());
  return { title: t('ویرایشگر کارت | هم‌هدیه', 'Card editor | Hamhediyeh'), robots: { index: false } };
}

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
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);

  const [detail, card, availableAssets] = await Promise.all([
    giftApi(endpoint, { headers }).catch(() => null),
    giftApi(`${endpoint}/card`, { headers }).catch(() => null),
    readAvailableDesignAssets(headers),
  ]);
  if (detail?.status === 401 || card?.status === 401) redirect('/login');
  if (detail?.status === 404 || card?.status === 404) notFound();

  async function save(document: CardDocument, version: number): Promise<CardSaveResult> {
    'use server';
    const t = translator(locale);
    const headers = await sessionHeaders();
    if (!headers) return { status: 'error', message: t("برای ذخیرهٔ کارت دوباره وارد حساب شوید.", "Sign in again to save the card.") };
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
    if (response?.status === 400) return { status: 'error', message: t("تنظیمات متن یا صفحه معتبر نیست.", "The text or page settings are invalid.") };
    if (response?.status === 401) return { status: 'error', message: t("برای ذخیرهٔ کارت دوباره وارد حساب شوید.", "Sign in again to save the card.") };
    if (response?.status === 404) return { status: 'error', message: t("این کارت دیگر قابل ویرایش نیست.", "This card can no longer be edited.") };
    return { status: 'error', message: t("ذخیرهٔ کارت انجام نشد. دوباره تلاش کنید.", "Could not save the card. Try again.") };
  }

  const record = detail?.ok ? await detail.json() as Celebration & { status?: string } : null;
  const initial = card?.ok ? await card.json() as CardRecord : null;
  return <main className="card-studio" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <WorkspaceNav locale={locale} />
    <nav className="card-studio-nav studio-navigation" aria-label={t("ناوبری ویرایشگر کارت", "Card editor navigation")}>
      <Link className="text-link" href={`/dashboard/design/${encoded}`}> {t("بازگشت به ویرایش طرح", "Back to design")} </Link>
      <Link className="text-link" href={`/dashboard/preview/${encoded}`}> {t("پیش‌نمایش و انتشار", "Preview and publish")} </Link>
      <Link className="text-link" href={`/dashboard/manage/${encoded}`}> {t("مدیریت جشن", "Manage celebration")} </Link>
    </nav>
    <header className="card-studio-header">
      <h1> {t("ویرایشگر کارت", "Card editor")} </h1>
      {record && <p dir="auto">{record.title}</p>}
    </header>
    {record && initial
      ? <CardEditor locale={locale} initial={initial} celebration={{ ...record, ...initial.legacy }} availableAssets={availableAssets}
        readOnly={record.status === 'CLOSED'} saveAction={save} />
      : <p role="alert"> {t("بارگیری کارت انجام نشد. صفحه را دوباره بارگیری کنید.", "Could not load the card. Reload the page to try again.")} </p>}
  </main>;
}
