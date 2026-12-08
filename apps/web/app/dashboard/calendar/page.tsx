import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand, occasionLabels } from '../../components';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { calendarMonth, eventTime, tehranDate } from './month';
import '../dashboard.css';
import styles from './calendar.module.css';

type Event = {
  id: string;
  kind: 'REMINDER' | 'DELIVERY';
  title: string;
  occasion: keyof typeof occasionLabels;
  at: string;
  status: string;
};
type Calendar = { items: Event[]; truncated: boolean };
const path = '/dashboard/calendar';
const number = new Intl.NumberFormat('fa-IR');
const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const shortWeekdays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const kindLabels = { REMINDER: 'یادآوری', DELIVERY: 'تحویل جشن' };
const statusLabels: Record<string, string> = { SCHEDULED: 'زمان‌بندی‌شده', SENT: 'انجام‌شده', PROCESSING: 'در حال انجام' };

export const metadata = { title: 'تقویم مناسبت‌ها | هم‌هدیه', robots: { index: false, follow: false } };

export default async function CalendarPage({ searchParams }: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const { date } = await searchParams;
  const month = calendarMonth(date);
  const query = new URLSearchParams({ from: month.from, until: month.until });
  const response = await giftApi(`calendar?${query}`, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  const calendar: Calendar | null = response?.ok ? await response.json().catch(() => null) : null;
  const byDay = new Map<string, Event[]>();
  for (const event of calendar?.items ?? []) {
    const date = new Date(event.at);
    if (!Number.isFinite(+date)) continue;
    const key = tehranDate(date);
    if (key < month.start || key >= month.end) continue;
    const items = byDay.get(key) ?? [];
    items.push(event);
    byDay.set(key, items);
  }
  const scheduledDays = month.days.filter(day => byDay.has(day.key));

  return <main className={`dashboard container ${styles.page}`} dir="rtl">
    <header className="dashboard-header">
      <Brand />
      <Link className="text-link" href="/dashboard">بازگشت به داشبورد</Link>
    </header>
    <h1>تقویم مناسبت‌ها</h1>
    <section className={styles.calendar} aria-labelledby="calendar-month">
      <div className={styles.monthbar}>
        <h2 id="calendar-month">{month.title}</h2>
        <nav className={styles.navigation} aria-label="ماه‌های تقویم">
          {month.previous && <Link prefetch={false} className="button button-small button-secondary" href={`${path}?date=${month.previous}`}>ماه قبل</Link>}
          <Link prefetch={false} className="button button-small button-secondary" href={path}>ماه جاری</Link>
          {month.next && <Link prefetch={false} className="button button-small button-secondary" href={`${path}?date=${month.next}`}>ماه بعد</Link>}
        </nav>
      </div>
      <div className={styles.weekdays} aria-hidden="true">
        {weekdays.map((day, index) => <span key={day}>
          <span className={styles.fullDay}>{day}</span><span className={styles.shortDay}>{shortWeekdays[index]}</span>
        </span>)}
      </div>
      <ol className={styles.days} aria-label="روزهای ماه">
        {month.days.map((day, index) => {
          const count = byDay.get(day.key)?.length ?? 0;
          const label = count ? `${day.label}، ${number.format(count)} برنامه` : day.label;
          const dayNumber = <time dateTime={day.key} aria-current={day.key === month.today ? 'date' : undefined}>
            {number.format(day.number)}
          </time>;
          return <li key={day.key} className={styles.day} data-today={day.key === month.today}
            style={index === 0 ? { gridColumnStart: month.leading + 1 } : undefined}>
            {count ? <a href={`#agenda-${day.key}`} aria-label={label}>{dayNumber}<span className={styles.mark} aria-hidden="true" /></a>
              : <span aria-label={label}>{dayNumber}</span>}
          </li>;
        })}
      </ol>
    </section>
    <section className={styles.agenda} aria-labelledby="agenda-heading">
      <h2 id="agenda-heading">برنامهٔ این ماه</h2>
      {!calendar ? <p role="alert">بارگیری برنامه‌ها ممکن نشد. <Link className="text-link" href={`${path}?date=${month.start}`}>تلاش دوباره</Link></p>
        : !scheduledDays.length ? <p>در این ماه برنامه‌ای ثبت نشده است.</p> : null}
      {calendar?.truncated && <p role="status">فقط بخشی از برنامه‌های این ماه نمایش داده می‌شود.</p>}
      {scheduledDays.map(day => <section key={day.key} id={`agenda-${day.key}`} className={styles.agendaDay}>
        <h3>{day.label}</h3>
        <ul className={styles.events}>
          {byDay.get(day.key)?.map(event => <li key={`${event.kind}-${event.id}`} className={styles.event} data-kind={event.kind}>
            <time dateTime={event.at}>{eventTime.format(new Date(event.at))}</time>
            <div className={styles.eventCopy}>
              <strong dir="auto">{event.title}</strong>
              <span>{kindLabels[event.kind]} · {occasionLabels[event.occasion] ?? occasionLabels.OTHER}</span>
            </div>
            {statusLabels[event.status] && <span className={styles.status}>{statusLabels[event.status]}</span>}
          </li>)}
        </ul>
      </section>)}
    </section>
  </main>;
}
