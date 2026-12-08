import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../../components';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import '../dashboard.css';
import styles from './notifications.module.css';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const path = '/dashboard/notifications';
const date = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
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
  if (!response?.ok) query.set('result', 'error');
  redirect(query.size ? `${path}?${query}` : path);
}

export default async function NotificationsPage({ searchParams }: {
  searchParams: Promise<{ after?: string; result?: string }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const query = await searchParams;
  const after = typeof query.after === 'string' && uuid.test(query.after) ? query.after : undefined;
  const response = await giftApi(after ? `notifications?after=${after}` : 'notifications', { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  const inbox: Inbox | null = response?.ok ? await response.json().catch(() => null) : null;

  return <main className={`dashboard container ${styles.page}`} dir="rtl">
    <header className="dashboard-header">
      <Brand />
      <Link className="text-link" href="/dashboard">بازگشت به داشبورد</Link>
    </header>
    <div className={styles.title}>
      <h1>اعلان‌ها</h1>
      {inbox && <p role="status">{inbox.unread.toLocaleString('fa-IR')} اعلان خوانده‌نشده</p>}
    </div>
    {query.result === 'error' && <p className="form-error" role="alert">به‌روزرسانی اعلان انجام نشد. دوباره تلاش کنید.</p>}
    {!inbox ? <div className={styles.panel}>
      <p role="alert">اعلان‌ها در دسترس نیستند.</p>
      <Link className="text-link" href={path}>بارگیری دوبارهٔ اعلان‌ها</Link>
    </div> : <section className={styles.panel} aria-label="صندوق اعلان">
      {inbox.unread > 0 && <form className={styles.tools} action={markRead.bind(null, null, after)}>
        <button type="submit" className="button button-secondary">خواندن همهٔ اعلان‌ها</button>
      </form>}
      {!inbox.items.length && <p>اعلانی برای نمایش نیست.</p>}
      {inbox.items.length > 0 && <ul className={styles.list}>
        {inbox.items.map(item => <li className={styles.notice} data-unread={item.readAt === null} key={item.id}>
          <div className={styles.copy}>
            <h2 dir="auto">{item.title}</h2>
            <p dir="auto">{item.body}</p>
          </div>
          <div className={styles.detail}>
            <time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
            {item.readAt === null && <form action={markRead.bind(null, item.id, after)}>
              <button type="submit" className="button button-small button-secondary">خواندن اعلان</button>
            </form>}
          </div>
        </li>)}
      </ul>}
      {(after || inbox.nextCursor) && <nav className={styles.pagination} aria-label="صفحه‌های اعلان‌ها">
        {after && <Link className="text-link" href={path}>ابتدای فهرست</Link>}
        {inbox.nextCursor && <Link className="text-link" href={`${path}?after=${encodeURIComponent(inbox.nextCursor)}`}>صفحهٔ بعد</Link>}
      </nav>}
    </section>}
  </main>;
}
