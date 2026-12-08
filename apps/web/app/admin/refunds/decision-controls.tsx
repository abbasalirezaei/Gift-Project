'use client';

import { useFormStatus } from 'react-dom';
import styles from '../../refunds.module.css';

export function DecisionControls() {
  const { pending } = useFormStatus();
  return <>
    <label className={styles.confirm}><input type="checkbox" name="confirmed" required disabled={pending} /> تصمیم را تأیید می‌کنم</label>
    <button type="submit" name="action" value="approve" disabled={pending}>تأیید بازپرداخت</button>
    <button type="submit" name="action" value="reject" className={styles.decline} disabled={pending}>رد درخواست</button>
    {pending && <span role="status">در حال ثبت تصمیم…</span>}
  </>;
}
