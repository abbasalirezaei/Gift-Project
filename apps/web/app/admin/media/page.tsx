import Image from 'next/image';
import Link from 'next/link';
import { AdminBadge, AdminSummary } from '../data-table';
import { interfaceLanguage } from '../../interface-language';
import { notFound, redirect } from 'next/navigation';
import { translator } from '../../account/language';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { AdminShell } from '../admin-shell';

type MediaAsset = {
  id: string; ownerId: string; storageProvider: string; storageKey: string;
  originalName: string | null; contentType: string | null; sizeBytes: string | null; previewUrl?: string | null;
  status: string; createdAt: string; deletedAt: string | null;
  owner: { id: string; displayName: string; email: string | null };
};
type MediaPage = { items: MediaAsset[]; hasMore: boolean; counts?: { total: number; images: number; ready: number } };

async function adminRead<T>(path: string, headers: HeadersInit): Promise<T | null> {
  const response = await giftApi(path, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ? await response.json() as T : null;
}

async function toggleMedia(id: string, action: 'restore' | 'delete', headers: HeadersInit) {
  const response = await giftApi(`admin/media/${id}${action === 'restore' ? '/restore' : ''}`, {
    method: action === 'restore' ? 'POST' : 'DELETE',
    headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ?? false;
}

function formatSize(bytes: string | null) {
  if (!bytes) return '—';
  const b = Number(bytes);
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
  return (b / (1024 * 1024)).toFixed(1) + ' MB';
}

export default async function AdminMedia({ searchParams }: { searchParams: Promise<{ page?: string; status?: string; owner?: string; result?: string; q?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;
  const status = query.status === 'UPLOADED' || query.status === 'PROCESSING' || query.status === 'READY' || query.status === 'FAILED' || query.status === 'DELETED' ? query.status : undefined;

  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 120) : '';
  const owner = typeof query.owner === 'string' ? query.owner.trim() : '';
  const params = new URLSearchParams({ ...(status ? { status } : {}), ...(owner ? { owner } : {}), ...(search ? { q: search } : {}) });
  const pageQuery = (index: number) => new URLSearchParams({ ...Object.fromEntries(params), page: String(index) });
  const data = await adminRead<MediaPage>('admin/media?' + pageQuery(page), headers);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });

  return (
    <AdminShell locale={locale} current="media" title={t('مدیریت مدیا و فایل‌ها', 'Media management')}>
      {query.result === 'saved' && <p role="status">{t('عملیات با موفقیت انجام شد.', 'Operation completed successfully.')}</p>}
      {query.result === 'error' && <p role="alert" className="alert">{t('انجام عملیات تأیید نشد.', 'Could not confirm the operation.')}</p>}
      {data?.counts && <AdminSummary icons={['file','media','check']} locale={locale} items={[
        { label: t('کل فایل‌ها', 'Total files'), value: data.counts.total },
        { label: t('تصاویر', 'Images'), value: data.counts.images },
        { label: t('فایل‌های آماده', 'Ready files'), value: data.counts.ready },
      ]} />}
      <section className="admin-section">
        <div className="admin-panel-toolbar"><h2>{t('فایل‌های ذخیره‌شده', 'Stored files')}</h2>
          <div className="admin-unavailable" title={t('بارگذاری و پوشه‌بندی از پنل هنوز فعال نیست.', 'Admin uploads and folders are unavailable.')}>
            <button type="button" disabled>{t('ساخت پوشه', 'Create folder')}</button>
            <button type="button" disabled>{t('بارگذاری فایل', 'Upload file')}</button>
          </div></div>
        <form className="admin-filters" action="/admin">
          <input type="hidden" name="tab" value="media" />
          <label>{t('جست‌وجوی فایل', 'Search files')} <input type="search" name="q" maxLength={120} defaultValue={search} /></label>
          <label>{t('وضعیت', 'Status')} <select name="status" defaultValue={status ?? ''}>
            <option value="">{t('همه', 'All')}</option>
            <option value="UPLOADED">{t('بارگذاری‌شده', 'Uploaded')}</option>
            <option value="PROCESSING">{t('در حال پردازش', 'Processing')}</option>
            <option value="READY">{t('آماده', 'Ready')}</option>
            <option value="FAILED">{t('ناموفق', 'Failed')}</option>
            <option value="DELETED">{t('حذف‌شده', 'Deleted')}</option>
          </select></label>
          <label>{t('مالک', 'Owner')} <input name="owner" defaultValue={owner} placeholder={t('شناسهٔ کاربر', 'User ID')} dir="ltr" /></label>
          <button>{t('اعمال فیلتر', 'Apply filters')}</button>
        </form>
        {!data ? <p role="alert">{t('دریافت فایل‌ها ممکن نیست.', 'Could not load media.')}</p>
          : !data.items.length ? <p>{t('فایلی در این صفحه نیست.', 'No media on this page.')}</p>
          : <ul className="admin-list admin-card-gallery">{data.items.map(asset => <li key={asset.id}>
            {asset.previewUrl
              ? <Image unoptimized src={asset.previewUrl} width={480} height={270} alt="" loading="eager" referrerPolicy="no-referrer" />
              : <div className="admin-media-placeholder">{t('پیش‌نمایش موجود نیست', 'Preview unavailable')}</div>}
            <div className="admin-media-row">
              <div className="admin-media-info">
                <h3>{asset.originalName ?? asset.id}</h3>
                <p><bdi>{asset.contentType ?? '—'}</bdi> · {formatSize(asset.sizeBytes)} · <AdminBadge tone={asset.deletedAt ? 'danger' : asset.status === 'READY' ? 'success' : asset.status === 'FAILED' ? 'danger' : 'warning'}>{asset.deletedAt ? t('حذف‌شده', 'Deleted') : asset.status}</AdminBadge></p>
                <p><bdi>{asset.owner.displayName}</bdi> · <bdi>{asset.owner.email}</bdi> · <time dateTime={asset.createdAt}>{date.format(new Date(asset.createdAt))}</time></p>
              </div>
              <div className="admin-media-actions">
                {asset.deletedAt ? (
                  <form action={async () => {
                  'use server';
                  const session = await sessionHeaders();
                  if (!session) redirect('/login');
                  const saved = await toggleMedia(asset.id, 'restore', session);
                  redirect('/admin?tab=media&result=' + (saved ? 'saved' : 'error'));
                }}>
                    <button>{t('بازگردانی', 'Restore')}</button>
                  </form>
                ) : (
                  <form action={async () => {
                  'use server';
                  const session = await sessionHeaders();
                  if (!session) redirect('/login');
                  const saved = await toggleMedia(asset.id, 'delete', session);
                  redirect('/admin?tab=media&result=' + (saved ? 'saved' : 'error'));
                }}>
                    <button>{t('حذف', 'Delete')}</button>
                  </form>
                )}
              </div>
            </div>
          </li>)}</ul>}
        {(page > 1 || data?.hasMore) && <nav aria-label={t('صفحه‌بندی', 'Pagination')}>
          {page > 1 && <Link href={'/admin?tab=media&' + pageQuery(page - 1)}>{t('صفحهٔ قبل', 'Previous page')}</Link>}
          {data?.hasMore && <Link href={'/admin?tab=media&' + pageQuery(page + 1)}>{t('صفحهٔ بعد', 'Next page')}</Link>}
        </nav>}
      </section>
    </AdminShell>
  );
}
