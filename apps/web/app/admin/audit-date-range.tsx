'use client';

import { useState } from 'react';
import { translator } from '../account/language';
import { PersianDatePicker } from '../dashboard/calendar/persian-date-picker';

export function AuditDateRange({ today, locale, from, through }: {
  today: string; locale: string; from?: string; through?: string;
}) {
  const [start, setStart] = useState(from ?? '');
  const [end, setEnd] = useState(through ?? '');
  const t = translator(locale);
  return <>
    <PersianDatePicker name="from" label={t('از تاریخ', 'From date')} value={start} onChange={setStart} today={today} locale={locale} min="2000-01-01" />
    <PersianDatePicker name="through" label={t('تا تاریخ', 'Through date')} value={end} onChange={setEnd} today={today} locale={locale} min="2000-01-01" />
    {(start || end) && <button type="button" onClick={() => { setStart(''); setEnd(''); }}>{t('پاک کردن تاریخ‌ها', 'Clear dates')}</button>}
  </>;
}
