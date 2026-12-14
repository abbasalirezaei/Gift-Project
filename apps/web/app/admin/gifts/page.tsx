import { notFound, redirect } from 'next/navigation';
import { translator } from '../../account/language';
import { interfaceLanguage } from '../../interface-language';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { AdminSummary } from '../data-table';
import { AdminShell } from '../admin-shell';

type GiftSuggestion = {
  id: string; celebrationId: string; authorId: string; title: string; description: string | null;
  createdAt: string; removedAt: string | null;
  author: { id: string; displayName: string; email: string | null };
  celebration: { id: string; title: string; slug: string };
  votes: { voterId: string }[];
};
type GiftPage = { items: GiftSuggestion[]; hasMore: boolean; counts?: { active: number; hidden: number } };

async function adminRead<T>(path: string, headers: HeadersInit): Promise<T | null> {
  const response = await giftApi(path, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ? await response.json() as T : null;
}

async function adminAction(id: string, action: 'restore' | 'delete', headers: HeadersInit) {
  const response = await giftApi(`admin/gifts/suggestions/${id}/${action === 'restore' ? 'restore' : ''}`, {
    method: action === 'restore' ? 'POST' : 'DELETE',
    headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ?? false;
}

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(new Date(value));
}

export default async function AdminGifts({ searchParams }: { searchParams: Promise<{ removed?: string; page?: string; result?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;

  const removed = query.removed === 'true';
  const data = await adminRead<GiftPage>(`admin/gifts/suggestions?page=${page}&removed=${removed}`, headers);
  const dateFmt = (v: string) => formatDate(v, locale);

  return (
    <AdminShell locale={locale} current="gifts" title={t('مدیریت پیشنهادهای هدیه', 'Gift suggestions management')}>
      {query.result === 'saved' && <p role="status" className="alert">{t('عملیات با موفقیت انجام شد.', 'Operation completed successfully.')}</p>}
      {query.result === 'error' && <p role="alert" className="alert">{t('انجام عملیات تأیید نشد.', 'Could not confirm the operation.')}</p>}
      {data?.counts && <AdminSummary locale={locale} icons={['gifts','check','refunds']} items={[
        { label: t('کل پیشنهادها', 'All suggestions'), value: data.counts.active + data.counts.hidden },
        { label: t('قابل نمایش', 'Visible'), value: data.counts.active },
        { label: t('حذف‌شده', 'Removed'), value: data.counts.hidden },
      ]} />}
      <section className="admin-section">
        <nav className="admin-queue-tabs">
          <a aria-current={!removed ? 'page' : undefined} href="/admin?tab=gifts">{t('قابل نمایش', 'Visible')}</a>
          <a aria-current={removed ? 'page' : undefined} href="/admin?tab=gifts&removed=true">{t('حذف‌شده', 'Removed')}</a>
        </nav>
        <h2>{t('پیشنهادهای هدیه', 'Gift suggestions')}</h2>
        {!data ? <p role="alert" className="alert">{t('دریافت پیشنهادها ممکن نیست.', 'Could not load suggestions.')}</p>
          : !data.items.length ? <p>{t('پیشنهادی در این صفحه نیست.', 'No suggestions on this page.')}</p>
          : <ul className="admin-list admin-card-gallery">{data.items.map(suggestion => <li key={suggestion.id}>
            <h3 dir="auto">{suggestion.title}</h3>
            <p>{suggestion.description ?? t('بدون توضیح', 'No description')}</p>
            <p>
              <bdi>{suggestion.author.displayName}</bdi> · <bdi>{suggestion.author.email}</bdi> ·
              {t('جشن', 'Celebration')}: <bdi>{suggestion.celebration.title}</bdi> ·
              {t('رایها', 'Votes')}: {suggestion.votes.length} ·
              {t('تاریخ', 'Date')}: {dateFmt(suggestion.createdAt)}
            </p>
            {suggestion.removedAt ? (
              <form action={async () => {
                  'use server';
                  const session = await sessionHeaders();
                  if (!session) redirect('/login');
                  const saved = await adminAction(suggestion.id, 'restore', session);
                  redirect('/admin?tab=gifts&removed=' + removed + '&result=' + (saved ? 'saved' : 'error'));
                }}>
                <button className="primary">{t('بازگردانی', 'Restore')}</button>
              </form>
            ) : (
              <form action={async () => {
                  'use server';
                  const session = await sessionHeaders();
                  if (!session) redirect('/login');
                  const saved = await adminAction(suggestion.id, 'delete', session);
                  redirect('/admin?tab=gifts&removed=' + removed + '&result=' + (saved ? 'saved' : 'error'));
                }}>
                <button className="danger">{t('حذف', 'Delete')}</button>
              </form>
            )}
          </li>)}</ul>}
        {(page > 1 || data?.hasMore) && <nav className="admin-pagination" aria-label={t('صفحه‌بندی', 'Pagination')}>
          {page > 1 && <a href={`/admin?tab=gifts&removed=${removed}&page=${page - 1}`}>{t('صفحهٔ قبل', 'Previous page')}</a>}
          {data?.hasMore && <a href={`/admin?tab=gifts&removed=${removed}&page=${page + 1}`}>{t('صفحهٔ بعد', 'Next page')}</a>}
        </nav>}
      </section>
    </AdminShell>
  );
}
