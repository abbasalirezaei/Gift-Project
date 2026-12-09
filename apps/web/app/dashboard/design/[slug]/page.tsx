import '../studio.css';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { giftApi, type Celebration } from '../../../data';
import { sessionHeaders } from '../../../session';
import { AppearanceEditor } from './appearance-editor';
import { interfaceLanguage } from '../../../interface-language';
import { WorkspaceNav } from '../../workspace-nav';
import { translator } from '../../../account/language';
import './editor.css';

export const metadata = { title: 'ویرایش طرح | هم‌هدیه', robots: { index: false } };

export default async function DesignPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ templateResult?: string }> }) {
  const { slug } = await params;
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const endpoint = `owner/celebrations/${encodeURIComponent(slug)}`;
  const response = await giftApi(endpoint, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main><Link href="/dashboard">بازگشت به داشبورد</Link><p role="status">ویرایش طرح موقتاً در دسترس نیست.</p></main>;
  const record: Celebration = await response.json();
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const { title, description, cardTheme, beneficiary, displayMode, appearance } = record;
  const result = (await searchParams).templateResult;
  const premiumResponse = await giftApi(`${endpoint}/templates`, { headers }).catch(() => null);
  const premium = premiumResponse?.ok ? await premiumResponse.json() as { premium: boolean; items: { slug: string; name: string }[] } : null;
  async function choose(form: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const response = await giftApi(`${endpoint}/template`, { method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ template: form.get('template') }) }).catch(() => null);
    redirect(`/dashboard/design/${encodeURIComponent(slug)}?templateResult=${response?.ok ? 'saved' : response?.status === 403 ? 'locked' : 'error'}`);
  }
  const library = await giftApi('owner/templates', { headers }).catch(() => null);
  const templates: { id: string; name: string }[] = library?.ok ? await library.json() : [];

  async function storeTemplate(name: string, appearance: NonNullable<Celebration['appearance']>) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) return null;
    const response = await giftApi('owner/templates', { method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ name, appearance, kind: displayMode ?? 'CARD' }),
    });
    return response.ok ? await response.json() as { id: string; name: string } : null;
  }

  async function loadTemplate(id: string) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers || !/^[0-9a-f-]{36}$/i.test(id)) return null;
    const response = await giftApi(`owner/templates/${id}`, { headers });
    return response.ok ? await response.json() as NonNullable<Celebration['appearance']> : null;
  }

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
      <div lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}><WorkspaceNav locale={locale} /></div>
      <nav className="studio-navigation" aria-label="ناوبری ویرایش طرح">
        <Link className="text-link" href="/dashboard">داشبورد</Link>
        <Link className="text-link" href={`/dashboard/preview/${encodeURIComponent(slug)}`}>نمای جشن</Link>
      </nav>
      <h1>ویرایش طرح جشن</h1>
      {(displayMode ?? 'CARD') === 'CARD' && <p><Link className="text-link" href={`/dashboard/design/${encodeURIComponent(slug)}/card`}>باز کردن ویرایشگر کارت</Link></p>}
      {displayMode === 'BOARD' && <p><Link className="text-link" href={`/dashboard/design/${encodeURIComponent(slug)}/board`}>باز کردن ویرایشگر برد</Link></p>}
      {!!premium?.items.length && <section>
        <h2>{t('قالب‌های پریمیوم', 'Premium templates')}</h2>
        {premium.premium ? <form action={choose}><label>{t('انتخاب قالب', 'Choose a template')} <select name="template">{premium.items.map(item =>
          <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
          <button>{t('اعمال قالب روی جشن', 'Apply template to celebration')}</button></form> : <>
          <p>{t('برای اعمال قالب‌های زیر، این جشن به پلن پریمیوم فعال نیاز دارد.', 'Applying these templates requires an active premium plan for this celebration.')}</p>
          <ul>{premium.items.map(item => <li key={item.slug}><bdi>{item.name}</bdi></li>)}</ul>
          <Link className="text-link" href={`/dashboard/manage/${encodeURIComponent(slug)}#plan`}>{t('وضعیت پلن جشن', 'Celebration plan status')}</Link>
        </>}
      </section>}
      {result && <p role="status">{result === 'saved' ? 'قالب اعمال شد.' : result === 'locked' ? 'پلن پریمیوم فعال برای این جشن لازم است.' : 'اعمال قالب ممکن نشد.'}</p>}
      <AppearanceEditor key={JSON.stringify([cardTheme, appearance])} celebration={{ slug, title, description, cardTheme, beneficiary, displayMode, appearance }} save={save}
        templates={templates} storeTemplate={storeTemplate} loadTemplate={loadTemplate} />
    </main>
  );
}
