import { WorkspaceNav } from '../workspace-nav';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { interfaceLanguage } from '../../interface-language';
import { translator } from '../../account/language';
import '../dashboard.css';
import styles from './notifications.module.css';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const path = '/dashboard/notifications';
type Notice = { id: string; type: string; title: string; body: string; readAt: string | null; createdAt: string };
type Inbox = { items: Notice[]; unread: number; nextCursor: string | null };

export const metadata = { title: 'اعلان‌ها | هم‌هدیه', robots: { index: false, follow: false } };

async function markRead(id: string | null, after: string | undefined) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const suffix = id === null ? 'read-all' : uuid.test(id) ? `${id}/read` : null;
  const response = suffix ? await giftApi(`notifications/${suffix}`, { method: 'POST', headers }).catch(() => null) : null;
  if (response?.status === 401) redirect('/login');
  const query = new URLSearchParams();
  if (after && uuid.test(after)) query.set('after', after);
  query.set('result', response?.ok ? (id === null ? 'read-all' : 'read') : 'error');
  redirect(query.size ? `${path}?${query}` : path);
}

export default async function NotificationsPage({ searchParams }: {
  searchParams: Promise<{ after?: string; result?: string }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const query = await searchParams;
  const after = typeof query.after === 'string' && uuid.test(query.after) ? query.after : undefined;
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
  const params = new URLSearchParams({ locale });
  if (after) params.set('after', after);
  const response = await giftApi(`notifications?${params}`, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  const inbox: Inbox | null = response?.ok ? await response.json().catch(() => null) : null;

  return <main className={`dashboard container ${styles.page}`} lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
    <WorkspaceNav locale={locale} current="notifications" unread={inbox?.unread} />
    <div className={styles.title}>
      <h1>{t('اعلان‌ها', 'Notifications')}</h1>
      {inbox && <p role="status">{inbox.unread.toLocaleString(locale)} {t('اعلان خوانده‌نشده', inbox.unread === 1 ? 'unread notification' : 'unread notifications')}</p>}
    </div>
    {query.result === 'error' && <p className="form-error" role="alert">{t('به‌روزرسانی اعلان انجام نشد. دوباره تلاش کنید.', 'Could not update notifications. Try again.')}</p>}
    {query.result === 'read-all' && <p className="form-message" role="status">{t('همهٔ اعلان‌ها خوانده شدند.', 'All notifications were marked as read.')}</p>}
    {query.result === 'read' && <p className="form-message" role="status">{t('اعلان خوانده شد.', 'Notification marked as read.')}</p>}
    {!inbox ? <div className={styles.panel}>
      <p role="alert">{t('اعلان‌ها در دسترس نیستند.', 'Notifications are unavailable.')}</p>
      <Link className="text-link" href={path}>{t('بارگیری دوبارهٔ اعلان‌ها', 'Reload notifications')}</Link>
    </div> : <section className={styles.panel} aria-label={t('صندوق اعلان', 'Notification inbox')}>
      {inbox.unread > 0 && <form className={styles.tools} action={markRead.bind(null, null, after)}>
        <button type="submit" className="button button-secondary">{t('خواندن همهٔ اعلان‌ها', 'Mark all as read')}</button>
      </form>}
      {!inbox.items.length && <p>{t('اعلانی برای نمایش نیست.', 'There are no notifications.')}</p>}
      {inbox.items.length > 0 && <ul className={styles.list}>
        {inbox.items.map(item => <li className={styles.notice} data-unread={item.readAt === null} key={item.id}>
          <div className={styles.copy}>
            <h2 dir="auto">{item.title}</h2>
            <p dir="auto">{item.body}</p>
          </div>
          <div className={styles.detail}>
            <span className="ds-badge" data-tone={item.readAt === null ? 'warning' : 'success'}>
              {item.readAt === null ? t('جدید', 'Unread') : t('خوانده‌شده', 'Read')}
            </span>
            <time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
            {item.readAt === null && <form action={markRead.bind(null, item.id, after)}>
              <button type="submit" className="button button-small button-secondary">{t('خواندن اعلان', 'Mark as read')}</button>
            </form>}
          </div>
        </li>)}
      </ul>}
      {(after || inbox.nextCursor) && <nav className={styles.pagination} aria-label={t('صفحه‌های اعلان‌ها', 'Notification pages')}>
        {after && <Link className="text-link" href={path}>{t('ابتدای فهرست', 'First page')}</Link>}
        {inbox.nextCursor && <Link className="text-link" href={`${path}?after=${encodeURIComponent(inbox.nextCursor)}`}>{t('صفحهٔ بعد', 'Next page')}</Link>}
      </nav>}
    </section>}
  </main>;
}
