import { randomUUID } from 'node:crypto';
import { WorkspaceNav } from '../workspace-nav';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { occasionLabels } from '../../components';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { interfaceLanguage } from '../../interface-language';
import { translator } from '../../account/language';
import { calendarMonth, daysUntil, tehranDate, tehranTime } from './month';
import { ReminderForm, type Attachment } from './reminder-form';
import type { AlertOption } from './occasion-options';
import { saveReminder } from './actions';
import '../dashboard.css';
import styles from './calendar.module.css';

type Event = {
  id: string;
  kind: 'REMINDER' | 'DELIVERY';
  title: string;
  occasion: keyof typeof occasionLabels;
  at: string;
  status: string;
  updatedAt?: string;
  recipientEmail?: string | null;
  recipientMessage?: string | null;
  attachedCelebrationId?: string | null;
  customAlerts?: boolean;
  annualDay?: number | null;
  alerts?: { dueAt: string; inApp: boolean; email: boolean }[];
};
type Calendar = { items: Event[]; truncated: boolean };
type Agenda = { items: Event[]; nextCursor: string | null };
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
  searchParams: Promise<{ date?: string | string[]; reminder?: string; after?: string | string[] }>;
}) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const { date, reminder, after } = await searchParams;
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const number = new Intl.NumberFormat(locale);
  const month = calendarMonth(date, new Date(), locale);
  const eventTime = new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Tehran', hour: 'numeric', minute: '2-digit' });
  const fullDate = new Intl.DateTimeFormat(locale, { calendar: 'persian', timeZone: 'Asia/Tehran', dateStyle: 'long', timeStyle: 'short' });
  const options: Record<string, string> = locale === 'en-US'
    ? { BIRTHDAY: 'Birthday', WEDDING: 'Wedding', ANNIVERSARY: 'Anniversary', GRADUATION: 'Graduation', OTHER: 'Other' }
    : occasionLabels;
  const dayNames = locale === 'en-US' ? ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] : weekdays;
  const dayAbbreviations = locale === 'en-US' ? ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'] : shortWeekdays;
  const query = new URLSearchParams({ from: month.from, until: month.until });
  const cursor = typeof after === 'string' ? after : '';
  const agendaLink = (next = '') => `${path}?${new URLSearchParams({ date: month.start, ...(next && { after: next }) })}#all-occasions`;
  const [response, agendaResponse, attachmentsResponse] = await Promise.all([
    giftApi(`calendar?${query}`, { headers }).catch(() => null),
    giftApi('calendar/agenda' + (cursor ? '?' + new URLSearchParams({ after: cursor }) : ''), { headers }).catch(() => null),
    giftApi('reminders/attachments', { headers }).catch(() => null),
  ]);
  if (response?.status === 401 || agendaResponse?.status === 401) redirect('/login');
  const calendar: Calendar | null = response?.ok ? await response.json().catch(() => null) : null;
  const agenda: Agenda | null = agendaResponse?.ok ? await agendaResponse.json().catch(() => null) : null;
  const attachments: Attachment[] | null = attachmentsResponse?.ok
    ? (await attachmentsResponse.json().catch(() => null))?.items ?? null : null;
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
    <Link className="text-link" href="/account#wallet">{t('هدیهٔ سریع از کیف پول', 'Quick gift from wallet')}</Link>
    <details className={styles.createReminder}>
      <summary>{t('افزودن یادآوری', 'Add reminder')}</summary>
      <ReminderForm locale={locale} options={options} today={month.today} attachments={attachments}
        action={saveReminder.bind(null, { kind: 'create', requestId: randomUUID() }, month.start, locale)} />
    </details>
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
      {reminder === 'saved' && <p role="status">{t('یادآوری ذخیره شد.', 'Reminder saved.')}</p>}
      {reminder === 'gift-sent' && <p role="status">{t('مناسبت ذخیره شد و هدیه به کیف پول گیرنده رفت.', 'The occasion was saved and the gift was sent.')}</p>}
      {reminder === 'gift-pending' && <p role="status">{t('مناسبت ذخیره شد و هدیه تا تأیید ایمیل گیرنده رزرو شد.', 'The occasion was saved and the gift is reserved until the recipient verifies their email.')}</p>}
      {reminder === 'cancelled' && <p role="status">{t('یادآوری لغو شد.', 'Reminder cancelled.')}</p>}
      {!calendar ? <p role="alert">{t("بارگیری برنامه‌ها ممکن نشد.","Could not load events.")}<Link className="text-link" href={`${path}?date=${month.start}`}>{t("تلاش دوباره","Try again")}</Link></p>
        : !scheduledDays.length ? <p>{t("در این ماه برنامه‌ای ثبت نشده است.","There are no events this month.")}</p> : null}
      {calendar?.truncated && <p role="status">{t("فقط بخشی از برنامه‌های این ماه نمایش داده می‌شود.","Only some events are shown for this month.")}</p>}
      {scheduledDays.map(day => <section key={day.key} id={`agenda-${day.key}`} tabIndex={-1} className={styles.agendaDay}>
        <h3>{day.label}</h3>
        <ul className={styles.events}>
          {byDay.get(day.key)?.map(event => {
            const remaining = daysUntil(month.today, day.key);
            return <li key={`${event.kind}-${event.id}`} className={styles.event} data-kind={event.kind}>
            <time dateTime={event.at}>{eventTime.format(new Date(event.at))}</time>
            <div className={styles.eventCopy}>
              <strong dir="auto">{event.title}</strong>
              <span>{t(kindLabels[event.kind], event.kind === 'REMINDER' ? 'Reminder' : 'Celebration delivery')} · {options[event.occasion] ?? options.OTHER}</span>
              {event.status === 'SCHEDULED' && remaining >= 0 && <span>{remaining === 0 ? t('امروز', 'Today')
                : t(`${number.format(remaining)} روز مانده`, `${number.format(remaining)} ${remaining === 1 ? 'day' : 'days'} left`)}</span>}
            </div>
            {statusLabels[event.status] && <span className={`ds-badge ${styles.status}`} data-tone={statusLabels[event.status][2]}>
              {t(statusLabels[event.status][0], statusLabels[event.status][1])}
            </span>}
            {event.kind === 'REMINDER' && event.status === 'SCHEDULED' && event.updatedAt && <div className={styles.reminderActions}>
              <details><summary>{t('ویرایش', 'Edit')}</summary>
                <ReminderForm locale={locale} options={options} today={month.today} attachments={attachments}
                  initial={{ name: event.title, occasion: event.occasion, date: day.key, time: tehranTime(new Date(event.at)),
                    recipientEmail: event.recipientEmail ?? '', recipientMessage: event.recipientMessage ?? '',
                    attachedCelebrationId: event.attachedCelebrationId ?? '',
                    annual: Boolean(event.annualDay),
                    alerts: event.customAlerts ? (event.alerts ?? []).map((alert): AlertOption => ({
                      days: String(daysUntil(tehranDate(new Date(alert.dueAt)), day.key)), time: tehranTime(new Date(alert.dueAt)),
                      channel: alert.inApp && alert.email ? 'both' : alert.inApp ? 'inApp' : 'email',
                    })) : undefined }}
                  action={saveReminder.bind(null, { kind: 'edit', id: event.id, version: event.updatedAt, giftId: randomUUID() }, month.start, locale)} />
              </details>
              <details><summary>{t('لغو یادآوری', 'Cancel reminder')}</summary>
                <ReminderForm locale={locale} options={options} today={month.today} cancel
                  action={saveReminder.bind(null, { kind: 'cancel', id: event.id, version: event.updatedAt }, month.start, locale)} />
              </details>
            </div>}
          </li>;
          })}
        </ul>
      </section>)}
    </section>
    </div>
    <section className={styles.agenda} aria-labelledby="all-occasions">
      <h2 id="all-occasions">{t('همهٔ مناسبت‌ها', 'All occasions')}</h2>
      {!agenda ? <p role="alert">{t('بارگیری فهرست مناسبت‌ها ممکن نشد.', 'Could not load all occasions.')} <Link href={agendaLink()}>{t('تلاش دوباره', 'Try again')}</Link></p>
        : !agenda.items.length ? <p>{t('در این صفحه مناسبتی وجود ندارد.', 'There are no occasions on this page.')}</p>
        : <ul className={styles.events}>
          {agenda.items.map(event => {
            const instant = new Date(event.at);
            const day = tehranDate(instant);
            const remaining = daysUntil(month.today, day);
            const status = statusLabels[event.status];
            const viewable = event.status === 'SCHEDULED' || event.status === 'SENT';
            return <li key={`${event.kind}-${event.id}`} className={styles.allEvent}>
              <div className={styles.eventCopy}>
                <strong dir="auto">{event.title}</strong>
                <span>{t(kindLabels[event.kind], event.kind === 'REMINDER' ? 'Reminder' : 'Celebration delivery')} · {options[event.occasion] ?? options.OTHER}</span>
                {!!event.annualDay && <span>{t('تکرار سالانه', 'Repeats yearly')}</span>}
                <time dateTime={event.at}>{fullDate.format(instant)}</time>
              </div>
              <div className={styles.allEventMeta}>
                {status && <span className="ds-badge" data-tone={status[2]}>{t(status[0], status[1])}</span>}
                {event.status === 'SCHEDULED' && remaining >= 0 && <span>{remaining === 0 ? t('امروز', 'Today')
                  : t(`${number.format(remaining)} روز مانده`, `${number.format(remaining)} ${remaining === 1 ? 'day' : 'days'} left`)}</span>}
                {viewable && <Link className="text-link" href={`${path}?date=${day}#agenda-${day}`}>{t('نمایش در تقویم', 'View in calendar')}</Link>}
              </div>
            </li>;
          })}
        </ul>}
      {(cursor || agenda?.nextCursor) && <nav className={styles.navigation} aria-label={t('صفحه‌بندی مناسبت‌ها', 'Occasion pages')}>
        {cursor && <Link className="button button-small button-secondary" href={agendaLink()}>{t('ابتدای فهرست', 'First page')}</Link>}
        {agenda?.nextCursor && <Link className="button button-small button-secondary" href={agendaLink(agenda.nextCursor)}>{t('صفحهٔ بعد', 'Next page')}</Link>}
      </nav>}
    </section>
  </main>;
}
