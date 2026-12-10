import { notFound, redirect } from 'next/navigation';
import { translator } from '../../account/language';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { AdminShell } from '../admin-shell';

type MediaAsset = {
  id: string; ownerId: string; storageProvider: string; storageKey: string;
  originalName: string | null; contentType: string | null; sizeBytes: string | null;
  status: string; createdAt: string; deletedAt: string | null;
  owner: { id: string; displayName: string; email: string | null };
};
type MediaPage = { items: MediaAsset[]; hasMore: boolean };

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

async function saveMediaFilter(form: FormData) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const status = form.get('status') as string;
  const owner = form.get('owner') as string;
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (owner) params.set('owner', owner);
  redirect('/admin?tab=media&' + params.toString() + '&result=saved');
}

function formatSize(bytes: string | null) {
  if (!bytes) return '—';
  const b = Number(bytes);
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
  return (b / (1024 * 1024)).toFixed(1) + ' MB';
}

export default async function AdminMedia({ searchParams }: { searchParams: Promise<{ page?: string; status?: string; owner?: string; result?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await (await import('../../interface-language')).interfaceLanguage(headers);
  const { translator: tFn } = await import('../../account/language');
  const t = tFn(await locale);
  const query = await searchParams;
  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;
  const status = query.status === 'UPLOADED' || query.status === 'PROCESSING' || query.status === 'READY' || query.status === 'FAILED' || query.status === 'DELETED' ? query.status : undefined;

  const data = await adminRead<MediaPage>(`admin/media?page=${page}&${status ? 'status=' + status + '&' : ''}${query.owner ? 'owner=' + query.owner : ''}`, headers);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });

  return (
    <AdminShell locale={locale} current="media" title={t('مدیریت مدیا و فایل‌ها', 'Media management')}>
      {query.result === 'saved' && <p role="status">{t('عملیات با موفقیت انجام شد.', 'Operation completed successfully.')}</p>}
      <section className="admin-section">
        <h2>{t('فایل‌های ذخیره‌شده', 'Stored files')}</h2>
        <form className="admin-filters" action={saveMediaFilter}>
          <input type="hidden" name="tab" value="media" />
          <label>{t('وضعیت', 'Status')} <select name="status" defaultValue={status ?? ''}>
            <option value="">{t('همه', 'All')}</option>
            <option value="UPLOADED">{t('بارگذاری‌شده', 'Uploaded')}</option>
            <option value="PROCESSING">{t('در حال پردازش', 'Processing')}</option>
            <option value="READY">{t('آماده', 'Ready')}</option>
            <option value="FAILED">{t('ناموفق', 'Failed')}</option>
            <option value="DELETED">{t('حذف‌شده', 'Deleted')}</option>
          </select></label>
          <label>{t('مالک', 'Owner')} <input name="owner" defaultValue={query.owner ?? ''} placeholder={t('شناسهٔ کاربر', 'User ID')} dir="ltr" /></label>
          <button>{t('اعمال فیلتر', 'Apply filters')}</button>
        </form>
        {!data ? <p role="alert">{t('دریافت فایل‌ها ممکن نیست.', 'Could not load media.')}</p>
          : !data.items.length ? <p>{t('فایلی در این صفحه نیست.', 'No media on this page.')}</p>
          : <ul className="admin-list">{data.items.map(asset => <li key={asset.id}>
            <div className="admin-media-row">
              <div className="admin-media-info">
                <h3>{asset.originalName ?? asset.id}</h3>
                <p><bdi>{asset.contentType ?? '—'}</bdi> · {formatSize(asset.sizeBytes)} · {t('وضعیت', 'Status')}: {asset.status}</p>
                <p><bdi>{asset.owner.displayName}</bdi> · <bdi>{asset.owner.email}</bdi> · <time dateTime={asset.createdAt}>{date.format(new Date(asset.createdAt))}</time></p>
              </div>
              <div className="admin-media-actions">
                {asset.deletedAt ? (
                  <form action={async () => { await toggleMedia(asset.id, 'restore', headers); return redirect('/admin?tab=media&result=saved'); }} method="POST">
                    <button>{t('بازگردانی', 'Restore')}</button>
                  </form>
                ) : (
                  <form action={async () => { await toggleMedia(asset.id, 'delete', headers); return redirect('/admin?tab=media&result=saved'); }} method="POST">
                    <button>{t('حذف', 'Delete')}</button>
                  </form>
                )}
              </div>
            </div>
          </li>)}</ul>}
        {(page > 1 || data?.hasMore) && <nav aria-label={t('صفحه‌بندی', 'Pagination')}>
          {page > 1 && <a href={`/admin?tab=media&page=${page - 1}&${status ? 'status=' + status + '&' : ''}${query.owner ? 'owner=' + query.owner : ''}`}>{t('صفحهٔ قبل', 'Previous page')}</a>}
          {data?.hasMore && <a href={`/admin?tab=media&page=${page + 1}&${status ? 'status=' + status + '&' : ''}${query.owner ? 'owner=' + query.owner : ''}`}>{t('صفحهٔ بعد', 'Next page')}</a>}
        </nav>}
      </section>
    </AdminShell>
  );
}
