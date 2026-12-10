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
type InvitationPage = { items: InvitationRow[]; hasMore: boolean };

async function adminRead<T>(path: string, headers: HeadersInit): Promise<T | null> {
  const response = await giftApi(path, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ? await response.json() as T : null;
}

async function adminAction(id: string, action: 'revoke' | 'delete', headers: HeadersInit) {
  const response = await giftApi(`admin/invitations/${id}/${action}`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ?? false;
}

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(new Date(value));
}

export default async function AdminInvitations({ searchParams }: { searchParams: Promise<{ page?: string; result?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;

  const data = await adminRead<InvitationPage>(`admin/invitations?page=${page}`, headers);
  const dateFmt = (v: string) => formatDate(v, locale);

  return (
    <AdminShell locale={locale} current="invitations" title={t('مدیریت دعوت‌نامه‌ها', 'Invitations management')}>
      {query.result === 'saved' && <p role="status" className="alert">{t('عملیات با موفقیت انجام شد.', 'Operation completed successfully.')}</p>}
      <section className="admin-section">
        <h2>{t('دعوت‌نامه‌ها', 'Invitations')}</h2>
        {!data ? <p role="alert" className="alert">{t('دریافت دعوت‌نامه‌ها ممکن نیست.', 'Could not load invitations.')}</p>
          : !data.items.length ? <p>{t('دعوت‌نامه‌ای در این صفحه نیست.', 'No invitations on this page.')}</p>
          : <ul className="admin-list">{data.items.map(inv => <li key={inv.id}>
            <h3>{inv.invitedEmail ?? t('بدون ایمیل', 'No email')}</h3>
            <p>
              {t('توسط', 'By')}: <bdi>{inv.invitedBy.displayName}</bdi> · {t('جشن', 'Celebration')}: <bdi>{inv.celebration.title}</bdi> ·
              {t('نقش', 'Role')}: {inv.role} · {t('تاریخ', 'Date')}: {dateFmt(inv.createdAt)}
            </p>
            {inv.acceptedAt ? <p>{t('پذیرفته شده', 'Accepted')} · {dateFmt(inv.acceptedAt)}</p> : null}
            {inv.revokedAt ? <p>{t('لغو شده', 'Revoked')} · {dateFmt(inv.revokedAt)}</p> : null}
            {!inv.acceptedAt && !inv.revokedAt ? (
              <form action={async () => { await adminAction(inv.id, 'revoke', headers); return redirect('/admin?tab=invitations&result=saved'); }} method="POST">
                <button className="danger">{t('لغو دعوت‌نامه', 'Revoke invitation')}</button>
              </form>
            ) : null}
            <form action={async () => { await adminAction(inv.id, 'delete', headers); return redirect('/admin?tab=invitations&result=saved'); }} method="POST">
              <button className="danger">{t('حذف دائمی', 'Permanent delete')}</button>
            </form>
          </li>)}</ul>}
        {(page > 1 || data?.hasMore) && <nav className="admin-pagination" aria-label={t('صفحه‌بندی', 'Pagination')}>
          {page > 1 && <a href={`/admin?tab=invitations&page=${page - 1}`}>{t('صفحهٔ قبل', 'Previous page')}</a>}
          {data?.hasMore && <a href={`/admin?tab=invitations&page=${page + 1}`}>{t('صفحهٔ بعد', 'Next page')}</a>}
        </nav>}
      </section>
    </AdminShell>
  );
}
