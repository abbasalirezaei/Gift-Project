import { notFound, redirect } from 'next/navigation';
import { translator } from '../../account/language';
import { interfaceLanguage } from '../../interface-language';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { AdminShell } from '../admin-shell';

type NotificationRow = {
  id: string; userId: string; type: string; payload: unknown; readAt: string | null; visible: boolean;
  createdAt: string; user: { id: string; displayName: string; email: string | null };
};
type NotificationPage = { items: NotificationRow[]; hasMore: boolean };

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

export default async function AdminNotifications({ searchParams }: { searchParams: Promise<{ page?: string; result?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;

  const data = await adminRead<NotificationPage>(`admin/notifications?page=${page}`, headers);
  const dateFmt = (v: string) => formatDate(v, locale);

  return (
    <AdminShell locale={locale} current="notifications" title={t('مدیریت اعلانات', 'Notifications management')}>
      {query.result === 'saved' && <p role="status" className="alert">{t('عملیات با موفقیت انجام شد.', 'Operation completed successfully.')}</p>}
      <section className="admin-section">
        <h2>{t('اعلان‌های سیستمی', 'System notifications')}</h2>
        {!data ? <p role="alert" className="alert">{t('دریافت اعلانات ممکن نیست.', 'Could not load notifications.')}</p>
          : !data.items.length ? <p>{t('اعلانی در این صفحه نیست.', 'No notifications on this page.')}</p>
          : <ul className="admin-list">{data.items.map(n => <li key={n.id}>
            <h3>{n.type}</h3>
            <p><bdi>{n.user.displayName}</bdi> · <bdi>{n.user.email}</bdi> · {t('خوانده شده', 'Read')}: {n.readAt ? 'بله' : 'خیر'} · {t('تاریخ', 'Date')}: {dateFmt(n.createdAt)}</p>
            <p className="admin-audit-data">{JSON.stringify(n.payload ?? {})}</p>
            {!n.readAt ? (
              <form action={async () => { await adminAction(n.id, 'read', headers); return redirect('/admin?tab=notifications&result=saved'); }} method="POST">
                <button className="primary">{t('علامت‌گذاری خوانده شده', 'Mark as read')}</button>
              </form>
            ) : null}
            <form action={async () => { await adminAction(n.id, 'delete', headers); return redirect('/admin?tab=notifications&result=saved'); }} method="POST">
              <button className="danger">{t('حذف', 'Delete')}</button>
            </form>
          </li>)}</ul>}
        {(page > 1 || data?.hasMore) && <nav className="admin-pagination" aria-label={t('صفحه‌بندی', 'Pagination')}>
          {page > 1 && <a href={`/admin?tab=notifications&page=${page - 1}`}>{t('صفحهٔ قبل', 'Previous page')}</a>}
          {data?.hasMore && <a href={`/admin?tab=notifications&page=${page + 1}`}>{t('صفحهٔ بعد', 'Next page')}</a>}
        </nav>}
      </section>
    </AdminShell>
  );
}
