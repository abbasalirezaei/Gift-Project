import { WorkspaceNav } from '../workspace-nav';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { occasionLabels } from '../../components';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { interfaceLanguage } from '../../interface-language';
import { translator } from '../../account/language';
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
const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const shortWeekdays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const kindLabels = { REMINDER: 'یادآوری', DELIVERY: 'تحویل جشن' };
const statusLabels: Record<string, [string, string, string]> = {
  SCHEDULED: ['زمان‌بندی‌شده', 'Scheduled', 'warning'],
  SENT: ['انجام‌شده', 'Sent', 'success'],
  PROCESSING: ['در حال انجام', 'In progress', 'warning'],
  FAILED: ['ناموفق', 'Failed', 'error'],
  CANCELLED: ['لغوشده', 'Cancelled', ''],
};

export const metadata = { title: 'تقویم مناسبت‌ها | هم‌هدیه', robots: { index: false, follow: false } };

export default async function CalendarPage({ searchParams }: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const { date } = await searchParams;
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const number = new Intl.NumberFormat(locale);
  const month = calendarMonth(date, new Date(), locale);
  const dayNames = locale === 'en-US' ? ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] : weekdays;
  const dayAbbreviations = locale === 'en-US' ? ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'] : shortWeekdays;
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

  return <main className={`dashboard container ${styles.page}`} lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
    <WorkspaceNav locale={locale} current="calendar" />
    <h1>{t("تقویم مناسبت‌ها","Occasion calendar")}</h1>
    <div className={styles.calendarLayout}>
    <section className={styles.calendar} aria-labelledby="calendar-month">
      <div className={styles.monthbar}>
        <h2 id="calendar-month">{month.title}</h2>
        <nav className={styles.navigation} aria-label={t("ماه‌های تقویم","Calendar months")}>
          {month.previous && <Link prefetch={false} className="button button-small button-secondary" href={`${path}?date=${month.previous}`}>{t("ماه قبل","Previous month")}</Link>}
          <Link prefetch={false} className="button button-small button-secondary" href={path}>{t("ماه جاری","Current month")}</Link>
          {month.next && <Link prefetch={false} className="button button-small button-secondary" href={`${path}?date=${month.next}`}>{t("ماه بعد","Next month")}</Link>}
        </nav>
      </div>
      <div className={styles.weekdays} aria-hidden="true">
        {dayNames.map((day, index) => <span key={day}>
          <span className={styles.fullDay}>{day}</span><span className={styles.shortDay}>{dayAbbreviations[index]}</span>
        </span>)}
      </div>
      <ol className={styles.days} aria-label={t("روزهای ماه","Days of the month")}>
        {month.days.map((day, index) => {
          const count = byDay.get(day.key)?.length ?? 0;
          const label = count ? `${day.label}${t('، ', ', ')}${number.format(count)} ${t('برنامه', count === 1 ? 'event' : 'events')}` : day.label;
          const dayNumber = <time dateTime={day.key} aria-current={day.key === month.today ? 'date' : undefined}>
            {number.format(day.number)}
          </time>;
          return <li key={day.key} className={styles.day} data-today={day.key === month.today}
            style={index === 0 ? { gridColumnStart: month.leading + 1 } : undefined}>
            {count ? <a href={`#agenda-${day.key}`} aria-label={label}>{dayNumber}<span className={styles.mark} aria-hidden="true">{number.format(count)}</span></a>
              : <span aria-label={label}>{dayNumber}</span>}
          </li>;
        })}
      </ol>
    </section>
    <section className={styles.agenda} aria-labelledby="agenda-heading">
      <h2 id="agenda-heading">{t("برنامهٔ این ماه","Monthly agenda")}</h2>
      {!calendar ? <p role="alert">{t("بارگیری برنامه‌ها ممکن نشد.","Could not load events.")}<Link className="text-link" href={`${path}?date=${month.start}`}>{t("تلاش دوباره","Try again")}</Link></p>
        : !scheduledDays.length ? <p>{t("در این ماه برنامه‌ای ثبت نشده است.","There are no events this month.")}</p> : null}
      {calendar?.truncated && <p role="status">{t("فقط بخشی از برنامه‌های این ماه نمایش داده می‌شود.","Only some events are shown for this month.")}</p>}
      {scheduledDays.map(day => <section key={day.key} id={`agenda-${day.key}`} tabIndex={-1} className={styles.agendaDay}>
        <h3>{day.label}</h3>
        <ul className={styles.events}>
          {byDay.get(day.key)?.map(event => <li key={`${event.kind}-${event.id}`} className={styles.event} data-kind={event.kind}>
            <time dateTime={event.at}>{eventTime.format(new Date(event.at))}</time>
            <div className={styles.eventCopy}>
              <strong dir="auto">{event.title}</strong>
              <span>{t(kindLabels[event.kind], event.kind === 'REMINDER' ? 'Reminder' : 'Celebration delivery')} · {t(occasionLabels[event.occasion] ?? occasionLabels.OTHER, event.occasion.toLowerCase())}</span>
            </div>
            {statusLabels[event.status] && <span className={`ds-badge ${styles.status}`} data-tone={statusLabels[event.status][2]}>
              {t(statusLabels[event.status][0], statusLabels[event.status][1])}
            </span>}
          </li>)}
        </ul>
      </section>)}
    </section>
    </div>
  </main>;
}
