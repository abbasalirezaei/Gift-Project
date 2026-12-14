'use client';

import { useId, useRef, useState } from 'react';
import { translator } from '../../account/language';
import { calendarMonth } from './month';
import styles from './calendar.module.css';

export function PersianDatePicker({ today, value, locale, onChange, name = 'date', label, min = today }: {
  today: string;
  name?: string;
  label?: string;
  min?: string;
  value: string;
  locale: string;
  onChange: (day: string) => void;
}) {
  const [anchor, setAnchor] = useState(value || today);
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const t = translator(locale);
  const month = calendarMonth(anchor, new Date(today + 'T12:00:00Z'), locale);
  const number = new Intl.NumberFormat(locale);
  const selected = value && new Intl.DateTimeFormat(locale, {
    calendar: 'persian', dateStyle: 'long', timeZone: 'Asia/Tehran',
  }).format(new Date(value + 'T12:00:00Z'));
  const weekdays = locale === 'en-US' ? ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'] : ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
  return <div className={styles.datePicker}>
    <span id={id + '-label'}>{label ?? t('تاریخ شمسی', 'Persian date')}</span>
    <input type="hidden" name={name} value={value} />
    <button ref={trigger} type="button" className="ds-input" aria-labelledby={id + '-label ' + id + '-value'}
      aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <span id={id + '-value'}>{selected || t('انتخاب تاریخ', 'Choose a date')}</span>
    </button>
    <div id={id} hidden={!open} className={styles.pickerPanel} onKeyDown={event => {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); }
    }}>
      <div className={styles.pickerHeader}>
        <button type="button" className="button button-secondary" disabled={!month.previous || month.start <= min}
          aria-label={t('ماه پیشین انتخابگر', 'Previous picker month')} onClick={() => month.previous && setAnchor(month.previous)}>
          <span aria-hidden="true">{locale === 'en-US' ? '‹' : '›'}</span>
        </button>
        <strong aria-live="polite">{month.title}</strong>
        <button type="button" className="button button-secondary" disabled={!month.next}
          aria-label={t('ماه بعدی انتخابگر', 'Next picker month')} onClick={() => month.next && setAnchor(month.next)}>
          <span aria-hidden="true">{locale === 'en-US' ? '›' : '‹'}</span>
        </button>
      </div>
      <div className={styles.weekdays} aria-hidden="true">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
      <div className={styles.pickerDays}>
        {month.days.map((day, index) => <button key={day.key} type="button" data-date={day.key}
          aria-label={day.label} aria-pressed={day.key === value}
          disabled={day.key < min || day.key > '2100-12-31'}
          style={index === 0 ? { gridColumnStart: month.leading + 1 } : undefined}
          onClick={() => { onChange(day.key); setOpen(false); trigger.current?.focus(); }}>
          {number.format(day.number)}
        </button>)}
      </div>
    </div>
  </div>;
}
