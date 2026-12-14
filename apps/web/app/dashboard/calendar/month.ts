const dayMs = 86_400_000;
const timeZone = 'Asia/Tehran';
const civil = new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const persianDay = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', { timeZone, day: 'numeric' });
const wallTime = new Intl.DateTimeFormat('sv-SE', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function tehranTime(date: Date) {
  return wallTime.format(date);
}

export function reminderInstant(day: unknown, time: unknown) {
  const date = anchorDate(day);
  if (!date || typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const [hours, minutes] = time.split(':').map(Number);
  const instant = new Date(Date.parse(boundary(date)) + (hours * 60 + minutes) * 60_000);
  return tehranDate(instant) === day && tehranTime(instant) === time ? instant : null;
}

export function daysUntil(today: string, target: string) {
  return (Date.parse(target) - Date.parse(today)) / dayMs;
}

export function tehranDate(date: Date) {
  return civil.format(date);
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function anchorDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '2000-01-01' || value > '2100-12-31') return null;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isFinite(+date) && isoDate(date) === value ? date : null;
}

function shift(date: Date, days: number) {
  return new Date(+date + days * dayMs);
}

function boundary(day: Date) {
  const key = isoDate(day);
  // Find the first instant of the Tehran civil day, including historical offset transitions.
  let low = +day - 2 * dayMs;
  let high = +day;
  while (low < high) {
    const midpoint = Math.floor((low + high) / 2);
    if (tehranDate(new Date(midpoint)) < key) low = midpoint + 1;
    else high = midpoint;
  }
  return new Date(low).toISOString();
}

export function dayBoundary(value: unknown, following = false) {
  const day = anchorDate(value);
  return day ? boundary(following ? shift(day, 1) : day) : undefined;
}

export function calendarMonth(value: unknown, now = new Date(), locale = 'fa-IR') {
  const monthTitle = new Intl.DateTimeFormat(locale, { calendar: 'persian', timeZone, month: 'long', year: 'numeric' });
  const agendaDate = new Intl.DateTimeFormat(locale, { calendar: 'persian', timeZone, weekday: 'long', day: 'numeric', month: 'long' });
  const today = tehranDate(now);
  const anchor = anchorDate(value) ?? new Date(`${today}T12:00:00.000Z`);
  const start = shift(anchor, 1 - Number(persianDay.format(anchor)));
  let end = shift(start, 29);
  while (Number(persianDay.format(end)) !== 1) end = shift(end, 1);
  const count = (+end - +start) / dayMs;
  const previous = isoDate(shift(start, -1));
  const next = isoDate(end);
  return {
    today, start: isoDate(start), end: next, title: monthTitle.format(start),
    previous: anchorDate(previous) ? previous : null, next: anchorDate(next) ? next : null,
    from: boundary(start), until: boundary(end),
    leading: (start.getUTCDay() + 1) % 7,
    days: Array.from({ length: count }, (_, index) => {
      const date = shift(start, index);
      return { key: isoDate(date), number: index + 1, label: agendaDate.format(date) };
    }),
  };
}
