import { AdminDataTable, AdminBadge, AdminSummary } from '../data-table';
import { notFound, redirect } from 'next/navigation';
import { translator } from '../../account/language';
import { interfaceLanguage } from '../../interface-language';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { AdminShell } from '../admin-shell';

type NotificationRow = {
  id: string; userId: string; type: string; payload: unknown; preview?: { title: string; body: string }; readAt: string | null; visible: boolean;
  createdAt: string; user: { id: string; displayName: string; email: string | null };
};
type NotificationPage = { items: NotificationRow[]; hasMore: boolean; counts?: Record<string, number> };

async function adminRead<T>(path: string, headers: HeadersInit): Promise<T | null> {
  const response = await giftApi(path, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ? await response.json() as T : null;
}

async function adminAction(id: string, action: 'read' | 'delete', headers: HeadersInit) {
  const response = await giftApi(`admin/notifications/${id}/${action === 'read' ? 'read' : ''}`, {
    method: action === 'read' ? 'POST' : 'DELETE',
    headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ?? false;
}

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(new Date(value));
}

export default async function AdminNotifications({ searchParams }: { searchParams: Promise<{ page?: string; result?: string; q?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;

  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 120) : '';
  const params = (index: number) => new URLSearchParams({ page: String(index), ...(search ? { q: search } : {}) });
  const data = await adminRead<NotificationPage>('admin/notifications?' + params(page) + '&locale=' + encodeURIComponent(locale), headers);
  const dateFmt = (v: string) => formatDate(v, locale);

  return (
    <AdminShell locale={locale} current="notifications" title={t('مدیریت اعلانات', 'Notifications management')}>
      {query.result === 'saved' && <p role="status" className="alert">{t('عملیات با موفقیت انجام شد.', 'Operation completed successfully.')}</p>}
      {query.result === 'error' && <p role="alert" className="alert">{t('انجام عملیات تأیید نشد.', 'Could not confirm the operation.')}</p>}
      {data?.counts && <AdminSummary icons={['notifications','check','clock','reports']} locale={locale} items={[
        { label: t('کل اعلان‌ها', 'Total notifications'), value: data.counts?.total ?? 0 },
        { label: t('خوانده‌شده', 'Read'), value: data.counts?.read ?? 0 },
        { label: t('خوانده‌نشده', 'Unread'), value: data.counts?.unread ?? 0 },
        { label: t('پنهان', 'Hidden'), value: data.counts?.hidden ?? 0 },
      ]} />}
      <section className="admin-section">
        <h2>{t('اعلان‌های سیستمی', 'System notifications')}</h2>
        <form action="/admin" className="admin-filters" role="search">
          <input type="hidden" name="tab" value="notifications" />
          <label>{t('جست‌وجو', 'Search')} <input type="search" name="q" maxLength={120} defaultValue={search} /></label>
          <button className="primary">{t('جست‌وجو', 'Search')}</button>
        </form>
        {!data ? <p role="alert" className="alert">{t('دریافت اعلانات ممکن نیست.', 'Could not load notifications.')}</p>
          : !data.items.length ? <p>{t('اعلانی در این صفحه نیست.', 'No notifications on this page.')}</p>
          : <AdminDataTable columns={[t('نوع', 'Type'), t('گیرنده', 'Recipient'), t('وضعیت', 'Status'), t('تاریخ', 'Date'), t('عملیات', 'Actions')]}>
          {data.items.map(n => <tr key={n.id}>
            <th scope="row">{n.preview?.title ?? n.type}<details><summary>{t('پیام', 'Message')}</summary><p dir="auto">{n.preview?.body ?? t('پیش‌نمایش موجود نیست', 'No preview available')}</p></details></th>
            <td><bdi>{n.user.displayName}</bdi><br/><bdi>{n.user.email}</bdi></td>
            <td><AdminBadge tone={n.readAt ? 'success' : undefined}>{n.readAt ? t('خوانده‌شده', 'Read') : t('خوانده‌نشده', 'Unread')}</AdminBadge></td>
            <td>{dateFmt(n.createdAt)}</td>
            <td>            {!n.readAt ? (
              <form action={async () => {
                  'use server';
                  const session = await sessionHeaders();
                  if (!session) redirect('/login');
                  const saved = await adminAction(n.id, 'read', session);
                  redirect('/admin?tab=notifications&result=' + (saved ? 'saved' : 'error'));
                }}>
                <button className="primary">{t('علامت‌گذاری خوانده شده', 'Mark as read')}</button>
              </form>
            ) : null}
            <form action={async () => {
                  'use server';
                  const session = await sessionHeaders();
                  if (!session) redirect('/login');
                  const saved = await adminAction(n.id, 'delete', session);
                  redirect('/admin?tab=notifications&result=' + (saved ? 'saved' : 'error'));
                }}>
              <button className="danger">{t('حذف', 'Delete')}</button>
            </form>
          </td></tr>)}</AdminDataTable>}
        {(page > 1 || data?.hasMore) && <nav className="admin-pagination" aria-label={t('صفحه‌بندی', 'Pagination')}>
          {page > 1 && <a href={'/admin?tab=notifications&' + params(page - 1)}>{t('صفحهٔ قبل', 'Previous page')}</a>}
          {data?.hasMore && <a href={'/admin?tab=notifications&' + params(page + 1)}>{t('صفحهٔ بعد', 'Next page')}</a>}
        </nav>}
      </section>
    </AdminShell>
  );
}
