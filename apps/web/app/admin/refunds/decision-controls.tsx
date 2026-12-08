'use client';

import { translator } from '../../account/language';
import { useFormStatus } from 'react-dom';
import styles from '../../refunds.module.css';

export function DecisionControls({ locale }: { locale: string }) {
  const t = translator(locale);
  const { pending } = useFormStatus();
  return <>
    <label className={styles.confirm}><input type="checkbox" name="confirmed" required disabled={pending} /> {t("تصمیم را تأیید می‌کنم", "I confirm my decision")} </label>
    <button type="submit" name="action" value="approve" disabled={pending}> {t("تأیید بازپرداخت", "Approve refund")} </button>
    <button type="submit" name="action" value="reject" className={styles.decline} disabled={pending}> {t("رد درخواست", "Reject request")} </button>
    {pending && <span role="status"> {t("در حال ثبت تصمیم…", "Saving decision…")} </span>}
  </>;
}
