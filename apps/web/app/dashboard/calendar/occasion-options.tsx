'use client';

import { useRef, useState } from 'react';
import { translator } from '../../account/language';
import styles from './calendar.module.css';

export type AlertOption = { days: string; time: string; channel: 'inApp' | 'email' | 'both' };
const defaultAlert: AlertOption = { days: '2', time: '', channel: 'both' };

export function OccasionOptions({ locale, initialAlerts, recipient }: {
  locale: string; initialAlerts?: AlertOption[]; recipient?: string;
}) {
  const [enabled, setEnabled] = useState(initialAlerts === undefined || initialAlerts.length > 0);
  const [alerts, setAlerts] = useState(() => (initialAlerts?.length ? initialAlerts : [defaultAlert]).map((row, id) => ({ ...row, id })));
  const nextId = useRef(alerts.length);
  const [gift, setGift] = useState(false);
  const [giftRecipient, setGiftRecipient] = useState(recipient ?? '');
  const [amount, setAmount] = useState('');
  const t = translator(locale);

  function update(id: number, patch: Partial<AlertOption>) {
    setAlerts(rows => rows.map(row => row.id === id ? { ...row, ...patch } : row));
  }

  return <>
    <details>
      <summary>{t('زمان و کانال یادآوری', 'Alert times and channels')}</summary>
      <div className={styles.recipientFields}>
        <label className={styles.confirm}><input type="checkbox" name="enableAlerts" checked={enabled}
          onChange={event => setEnabled(event.target.checked)} />{t('برای من یادآوری بفرست', 'Send me reminders')}</label>
        {enabled && <>
          {alerts.map((row, index) => <fieldset className={styles.alertRow} key={row.id}>
            <legend>{t('یادآوری', 'Reminder')} {new Intl.NumberFormat(locale).format(index + 1)}</legend>
            <label>{t('چند روز قبل', 'Days before')}
              <input className="ds-input" type="number" min={0} max={365} name="alertDays" required value={row.days}
                onChange={event => update(row.id, { days: event.target.value })} />
            </label>
            <label>{t('ساعت یادآوری به وقت تهران', 'Reminder time in Tehran')}
              <input className="ds-input" type="time" name="alertTime" dir="ltr" value={row.time}
                onChange={event => update(row.id, { time: event.target.value })} />
            </label>
            <label>{t('کانال ارسال', 'Delivery channel')}
              <select className="ds-select" name="alertChannel" value={row.channel}
                onChange={event => update(row.id, { channel: event.target.value as AlertOption['channel'] })}>
                <option value="both">{t('اعلان داخل سایت و ایمیل', 'In-app and email')}</option>
                <option value="inApp">{t('اعلان داخل سایت', 'In-app')}</option>
                <option value="email">{t('ایمیل', 'Email')}</option>
                <option disabled>{t('پیامک هنوز در دسترس نیست', 'SMS is unavailable')}</option>
              </select>
            </label>
            <button type="button" className="button button-secondary" disabled={alerts.length === 1}
              onClick={() => setAlerts(rows => rows.filter(item => item.id !== row.id))}>{t('حذف این زمان', 'Remove this time')}</button>
          </fieldset>)}
          <p>{t('اگر ساعت را خالی بگذاری، ساعت خود مناسبت استفاده می‌شود.', 'Leave the time blank to use the occasion time.')}</p>
          <button type="button" className="button button-secondary" disabled={alerts.length >= 10}
            onClick={() => { const id = nextId.current++; setAlerts(rows => [...rows, { ...defaultAlert, days: '1', id }]); }}>
            {t('افزودن زمان یادآوری', 'Add reminder time')}
          </button>
        </>}
      </div>
    </details>
    <label className={styles.confirm}><input type="checkbox" name="sendGift" checked={gift}
      onChange={event => setGift(event.target.checked)} />{t('می‌خواهم هدیه بدهم', 'Send a gift')}</label>
    {gift && <div className={styles.recipientFields}>
      <p>{t('مبلغ از کیف پولت کم می‌شود. اگر گیرنده هنوز حساب ندارد، هدیه با ایمیل او رزرو می‌شود.', 'The amount is deducted from your wallet. For recipients without an account, the gift is reserved by email.')}</p>
      <label>{t('ایمیل یا شمارهٔ ثبت‌شدهٔ گیرندهٔ هدیه', 'Gift recipient’s registered email or phone')}
        <input className="ds-input" name="giftRecipient" dir="ltr" required maxLength={254} value={giftRecipient}
          onChange={event => setGiftRecipient(event.target.value)} />
      </label>
      <label>{t('مبلغ هدیه به تومان', 'Gift amount in toman')}
        <input className="ds-input" name="giftAmount" dir="ltr" inputMode="numeric" required maxLength={15} value={amount}
          onChange={event => setAmount(event.target.value)} />
      </label>
      <p>{t('پرداخت مستقیم و شارژ کیف پول از طریق درگاه هنوز فعال نیست.', 'Direct payment and wallet top-up are unavailable.')}</p>
    </div>}
  </>;
}
