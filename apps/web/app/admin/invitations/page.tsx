import { AdminDataTable, AdminBadge, AdminSummary } from '../data-table';
import { notFound, redirect } from 'next/navigation';
import { translator } from '../../account/language';
import { interfaceLanguage } from '../../interface-language';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { AdminShell } from '../admin-shell';

type InvitationRow = {
  id: string; celebrationId: string; invitedById: string; invitedEmail: string | null; role: string;
  expiresAt: string; acceptedAt: string | null; revokedAt: string | null; createdAt: string;
  invitedBy: { id: string; displayName: string; email: string | null };
  celebration: { id: string; title: string; slug: string };
};
type InvitationPage = { items: InvitationRow[]; hasMore: boolean; counts?: Record<string, number> };

async function adminRead<T>(path: string, headers: HeadersInit): Promise<T | null> {
  const response = await giftApi(path, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ? await response.json() as T : null;
}

async function adminAction(id: string, action: 'revoke' | 'delete', headers: HeadersInit) {
  const response = await giftApi(`admin/invitations/${id}${action === 'revoke' ? '/revoke' : ''}`, {
    method: action === 'revoke' ? 'POST' : 'DELETE',
    headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ?? false;
}

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(new Date(value));
}

export default async function AdminInvitations({ searchParams }: { searchParams: Promise<{ page?: string; result?: string; q?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;

  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 120) : '';
  const params = (index: number) => new URLSearchParams({ page: String(index), ...(search ? { q: search } : {}) });
  const data = await adminRead<InvitationPage>('admin/invitations?' + params(page), headers);
  const now = Date.now();
  const dateFmt = (v: string) => formatDate(v, locale);

  return (
    <AdminShell locale={locale} current="invitations" title={t('مدیریت دعوت‌نامه‌ها', 'Invitations management')}>
      {query.result === 'saved' && <p role="status" className="alert">{t('عملیات با موفقیت انجام شد.', 'Operation completed successfully.')}</p>}
      {query.result === 'error' && <p role="alert" className="alert">{t('انجام عملیات تأیید نشد.', 'Could not confirm the operation.')}</p>}
      {data?.counts && <AdminSummary icons={['invitations','check','clock','refunds']} locale={locale} items={[
        { label: t('کل دعوت‌نامه‌ها', 'Total invitations'), value: data.counts?.total ?? 0 },
        { label: t('پذیرفته‌شده', 'Accepted'), value: data.counts?.accepted ?? 0 },
        { label: t('در انتظار', 'Pending'), value: data.counts?.pending ?? 0 },
        { label: t('لغوشده', 'Revoked'), value: data.counts?.revoked ?? 0 },
      ]} />}
      <section className="admin-section">
        <h2>{t('دعوت‌نامه‌ها', 'Invitations')}</h2>
        <form action="/admin" className="admin-filters" role="search">
          <input type="hidden" name="tab" value="invitations" />
          <label>{t('جست‌وجو', 'Search')} <input type="search" name="q" maxLength={120} defaultValue={search} /></label>
          <button className="primary">{t('جست‌وجو', 'Search')}</button>
        </form>
        {!data ? <p role="alert" className="alert">{t('دریافت دعوت‌نامه‌ها ممکن نیست.', 'Could not load invitations.')}</p>
          : !data.items.length ? <p>{t('دعوت‌نامه‌ای در این صفحه نیست.', 'No invitations on this page.')}</p>
          : <AdminDataTable columns={[t('جشن', 'Celebration'), t('گیرنده', 'Recipient'), t('فرستنده', 'Sender'), t('تاریخ', 'Date'), t('وضعیت', 'Status'), t('عملیات', 'Actions')]}>
          {data.items.map(inv => <tr key={inv.id}>
            <th scope="row"><bdi>{inv.celebration.title}</bdi></th>
            <td><bdi>{inv.invitedEmail ?? '—'}</bdi></td>
            <td><bdi>{inv.invitedBy.displayName}</bdi></td>
            <td>{dateFmt(inv.createdAt)}</td>
            <td><AdminBadge tone={inv.revokedAt ? 'danger' : inv.acceptedAt ? 'success' : 'warning'}>{
              inv.revokedAt ? t('لغوشده', 'Revoked') : inv.acceptedAt ? t('پذیرفته‌شده', 'Accepted') : Date.parse(inv.expiresAt) <= now ? t('منقضی‌شده', 'Expired') : t('در انتظار', 'Pending')
            }</AdminBadge></td>
            <td>            {!inv.acceptedAt && !inv.revokedAt ? (
              <form action={async () => {
                  'use server';
                  const session = await sessionHeaders();
                  if (!session) redirect('/login');
                  const saved = await adminAction(inv.id, 'revoke', session);
                  redirect('/admin?tab=invitations&result=' + (saved ? 'saved' : 'error'));
                }}>
                <button className="danger">{t('لغو دعوت‌نامه', 'Revoke invitation')}</button>
              </form>
            ) : null}
            <form action={async () => {
                  'use server';
                  const session = await sessionHeaders();
                  if (!session) redirect('/login');
                  const saved = await adminAction(inv.id, 'delete', session);
                  redirect('/admin?tab=invitations&result=' + (saved ? 'saved' : 'error'));
                }}>
              <button className="danger">{t('حذف دائمی', 'Permanent delete')}</button>
            </form>
          </td></tr>)}</AdminDataTable>}
        {(page > 1 || data?.hasMore) && <nav className="admin-pagination" aria-label={t('صفحه‌بندی', 'Pagination')}>
          {page > 1 && <a href={'/admin?tab=invitations&' + params(page - 1)}>{t('صفحهٔ قبل', 'Previous page')}</a>}
          {data?.hasMore && <a href={'/admin?tab=invitations&' + params(page + 1)}>{t('صفحهٔ بعد', 'Next page')}</a>}
        </nav>}
      </section>
    </AdminShell>
  );
}
