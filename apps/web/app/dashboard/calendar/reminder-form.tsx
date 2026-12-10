'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { translator } from '../../account/language';
import { PersianDatePicker } from './persian-date-picker';
import { OccasionOptions, type AlertOption } from './occasion-options';
import styles from './calendar.module.css';

type Fields = { name: string; occasion: string; date: string; time: string; recipientEmail: string; recipientMessage: string;
  attachedCelebrationId: string; alerts?: AlertOption[]; annual?: boolean };
export type Attachment = { id: string; title: string; slug: string; displayMode: 'CARD' | 'BOARD' };

export function ReminderForm({ action, locale, options, initial, today, attachments = null, cancel = false }: {
  action: (previous: string, form: FormData) => Promise<string>;
  locale: string;
  options: Record<string, string>;
  initial?: Fields;
  today: string;
  attachments?: Attachment[] | null;
  cancel?: boolean;
}) {
  const [error, submit, pending] = useActionState(action, '');
  const [values, setValues] = useState(initial ?? {
    name: '', occasion: 'BIRTHDAY', date: '', time: '', recipientEmail: '', recipientMessage: '', attachedCelebrationId: '',
  });
  const [showMessage, setShowMessage] = useState(Boolean(initial?.recipientEmail));
  const t = translator(locale);
  const selected = attachments?.find(item => item.id === values.attachedCelebrationId);
  return <form className={styles.reminderForm} action={submit}>
    {cancel ? <label className={styles.confirm}><input type="checkbox" name="confirmed" required />
      {t('لغو این یادآوری را تأیید می‌کنم', 'I confirm cancelling this reminder')}
    </label> : <>
      <label>{t('نام دریافت‌کننده', 'Recipient name')}
        <input className="ds-input" name="name" dir="auto" required maxLength={100} value={values.name}
          onChange={event => setValues({ ...values, name: event.target.value })} />
      </label>
      <label>{t('نوع مناسبت', 'Occasion')}
        <select className="ds-select" name="occasion" value={values.occasion}
          onChange={event => setValues({ ...values, occasion: event.target.value })}>
          {Object.entries(options).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <div className={styles.formDates}>
        <PersianDatePicker today={today} locale={locale} value={values.date}
          onChange={date => setValues({ ...values, date })} />
        <label>{t('ساعت تهران', 'Tehran time')}
          <input className="ds-input" type="time" name="time" dir="ltr" required value={values.time}
            onChange={event => setValues({ ...values, time: event.target.value })} />
        </label>
      </div>
      <label className={styles.confirm}><input type="checkbox" name="annual" defaultChecked={initial?.annual} />
        {t('هر سال در همین تاریخ شمسی تکرار شود', 'Repeat every year on this Persian date')}
      </label>
      <details open={showMessage} onToggle={event => setShowMessage(event.currentTarget.open)}>
        <summary>{t('زمان‌بندی ایمیل برای گیرنده', 'Schedule an email for the recipient')}</summary>
        <div className={styles.recipientFields}>
          <p>{t('این پیام در تاریخ و ساعت انتخاب‌شده برای گیرنده ارسال می‌شود. برای حذف آن، ایمیل، متن و پیوست را پاک کنید.',
            'The recipient will receive this message at the selected date and time. To remove it, clear the email, message and attachment.')}</p>
          <label>{t('ایمیل گیرنده', 'Recipient email')}
            <input className="ds-input" type="email" name="recipientEmail" maxLength={254} dir="ltr" value={values.recipientEmail}
              onChange={event => setValues({ ...values, recipientEmail: event.target.value })} />
          </label>
          <label>{t('متن پیام مناسبت', 'Occasion message')}
            <textarea className="ds-input" name="recipientMessage" rows={4} maxLength={2000} dir="auto" value={values.recipientMessage}
              onChange={event => setValues({ ...values, recipientMessage: event.target.value })} />
          </label>
          <label>{t('پیوست کارت یا برد', 'Attach a card or board')}
            <select className="ds-select" name="attachedCelebrationId" value={values.attachedCelebrationId}
              onChange={event => setValues({ ...values, attachedCelebrationId: event.target.value })}>
              <option value="">{t('بدون پیوست', 'No attachment')}</option>
              {values.attachedCelebrationId && !selected && <option value={values.attachedCelebrationId}>
                {t('پیوست قبلی در فهرست در دسترس نیست', 'Previous attachment is unavailable')}
              </option>}
              {attachments?.map(item => <option key={item.id} value={item.id}>
                {item.displayMode === 'BOARD' ? t('برد', 'Board') : t('کارت', 'Card')} · {item.title}
              </option>)}
            </select>
          </label>
          {selected ? <Link className="text-link" href={`/celebrations/${encodeURIComponent(selected.slug)}`} target="_blank" rel="noreferrer">
            {t('باز کردن پیش‌نمایش پیوست', 'Preview attachment')}
          </Link> : <p>{attachments === null
            ? t('فهرست کارت‌ها و بردها در دسترس نیست.', 'The card and board list is unavailable.')
            : t('کارت‌ها و بردهای منتشرشده با دسترسی عمومی یا «فقط با پیوند» قابل انتخاب‌اند.',
              'Choose a published card or board that is public or accessible by link.')}</p>}
        </div>
      </details>
      <OccasionOptions locale={locale} initialAlerts={initial?.alerts} recipient={values.recipientEmail} />
    </>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <button className={`button ${cancel ? 'button-secondary' : 'button-primary'}`} disabled={pending}>
      {pending ? t('در حال ثبت…', 'Saving…') : cancel ? t('تأیید لغو', 'Confirm cancellation') : t('ذخیرهٔ یادآوری', 'Save reminder')}
    </button>
  </form>;
}
