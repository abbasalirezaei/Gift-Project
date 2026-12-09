import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CelebrationView } from '../../../celebrations/celebration-view';
import { giftApi, type Celebration, type CelebrationDesignDocument } from '../../../data';
import { sessionHeaders } from '../../../session';
import { interfaceLanguage } from '../../../interface-language';
import { WorkspaceNav } from '../../workspace-nav';
import { PublishForm } from '../../publish-form';
import { SaveButton } from '../../save-button';
import '../../dashboard.css';
import '../../design/studio.css';

export const metadata = { title: 'نمای جشن | هم‌هدیه', robots: { index: false } };

type PreviewRecord = { version: number; publishedVersion: number | null; design: CelebrationDesignDocument | null };
type OwnerCelebration = Celebration & {
  status: string;
  managementRole: 'OWNER' | 'CO_ADMIN';
  visibility: 'PRIVATE' | 'UNLISTED' | 'PUBLIC';
  recipientPreview?: Pick<Celebration, 'messagePage' | 'gifts'>;
};

export default async function Preview({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ publication?: string }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const { slug } = await params;
  const encoded = encodeURIComponent(slug);
  const endpoint = `owner/celebrations/${encoded}`;
  const previewUrl = `/dashboard/preview/${encoded}`;
  const [response, publicationResponse, locale] = await Promise.all([
    giftApi(endpoint, { headers }).catch(() => null),
    giftApi(`${endpoint}/design-publication`, { headers }).catch(() => null),
    interfaceLanguage(headers),
  ]);
  if (response?.status === 401 || publicationResponse?.status === 401) redirect('/login');
  if (response?.status === 404 || publicationResponse?.status === 404) notFound();
  if (!response?.ok) return <main><Link href="/dashboard">بازگشت به داشبورد</Link><p role="status">نمای جشن موقتاً در دسترس نیست.</p></main>;
  const celebration: OwnerCelebration = await response.json();
  const record: PreviewRecord | null = publicationResponse?.ok ? await publicationResponse.json() : null;
  const { publication } = await searchParams;
  const draft = celebration.status === 'DRAFT';
  const kind = record?.design?.kind;
  const version = record?.version;
  const canPublish = celebration.managementRole === 'OWNER' && celebration.status !== 'CLOSED';

  async function publish(form: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const response = await giftApi(`${endpoint}/design-publication`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ kind, version, visibility: draft ? form.get('visibility') : undefined }),
    }).catch(() => null);
    if (response?.status === 401) redirect('/login');
    redirect(`${previewUrl}?publication=${response?.ok ? 'saved' : response?.status === 409 ? 'conflict' : 'error'}`);
  }
  async function loadMore(cursor: string) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) return null;
    const response = await giftApi(`${endpoint}/messages?audience=recipient&cursor=${encodeURIComponent(cursor)}`, { headers }).catch(() => null);
    return response?.ok ? response.json() : null;
  }
  return (
    <div className="studio-preview-shell" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
      <WorkspaceNav locale={locale} />
      <CelebrationView celebration={{ ...celebration, ...celebration.recipientPreview }} draftDesign={record?.design}
        ownerLabel="پیش‌نمایش طرح ذخیره‌شده" loadMore={loadMore} locale={locale}>
        <nav className="celebration-nav studio-navigation" aria-label="پیوندهای طرح">
          <Link href={`/dashboard/design/${encoded}/${celebration.displayMode === 'BOARD' ? 'board' : 'card'}`}>بازگشت به ویرایشگر</Link>
          {celebration.status === 'ACTIVE' && celebration.visibility !== 'PRIVATE' &&
            <Link href={`/celebrations/${encoded}`}>مشاهدهٔ صفحهٔ منتشرشده</Link>}
        </nav>
        {!record && <p role="alert">بارگیری طرح ذخیره‌شده انجام نشد. صفحه را دوباره بارگیری کنید.</p>}
        {publication === 'saved' && <p role="status">طرح منتشر شد.</p>}
        {publication === 'conflict' && <p role="alert">انتشار انجام نشد. نسخهٔ پیش‌نمایش را بررسی کنید و دوباره تلاش کنید.</p>}
        {publication === 'error' && <p role="alert">انتشار انجام نشد. دوباره تلاش کنید.</p>}
        {canPublish && record && draft && <PublishForm slug={slug} visibility={celebration.visibility}
          publishDesign={kind ? publish : undefined} />}
        {canPublish && record?.design && !draft && (record.version === record.publishedVersion
          ? <p>این نسخه منتشر شده است.</p>
          : <form className="dashboard-form dashboard-publish" action={publish}>
            <SaveButton label="انتشار این نسخه" />
          </form>)}
      </CelebrationView>
    </div>
  );
}
