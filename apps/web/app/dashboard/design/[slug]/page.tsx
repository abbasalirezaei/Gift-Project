import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { giftApi, type Celebration } from '../../../data';
import { sessionHeaders } from '../../../session';
import { AppearanceEditor } from './appearance-editor';
import './editor.css';

export const metadata = { title: 'ویرایش طرح | هم‌هدیه', robots: { index: false } };

export default async function DesignPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const endpoint = `owner/celebrations/${encodeURIComponent(slug)}`;
  const response = await giftApi(endpoint, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main><Link href="/dashboard">بازگشت به داشبورد</Link><p role="status">ویرایش طرح موقتاً در دسترس نیست.</p></main>;
  const record: Celebration = await response.json();
  const { title, description, cardTheme, beneficiary, displayMode, appearance } = record;

  async function save(appearance: Celebration['appearance']) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) return 'برای ذخیرهٔ طرح دوباره وارد حساب شوید.';
    const result = await giftApi(`${endpoint}/appearance`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ appearance }),
    }).catch(() => null);
    if (result?.ok) return null;
    return result?.status === 400 ? 'تنظیمات یا تصویر معتبر نیست.' : 'ذخیرهٔ طرح انجام نشد. دوباره تلاش کنید.';
  }

  return (
    <main className="appearance-page" dir="rtl">
      <nav aria-label="ناوبری ویرایش طرح">
        <Link className="text-link" href="/dashboard">داشبورد</Link>
        <Link className="text-link" href={`/dashboard/preview/${encodeURIComponent(slug)}`}>نمای جشن</Link>
      </nav>
      <h1>ویرایش طرح جشن</h1>
      <AppearanceEditor celebration={{ slug, title, description, cardTheme, beneficiary, displayMode, appearance }} save={save} />
    </main>
  );
}
