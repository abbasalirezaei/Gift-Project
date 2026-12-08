'use client';

import { useActionState, useState } from 'react';
import { TextInput } from '../../../../../ui';
import styles from '../../../../../refunds.module.css';

export function RefundRequestForm({ action }: { action: (previous: string, fields: FormData) => Promise<string> }) {
  const [message, dispatch, pending] = useActionState(action, '');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  return <form className={styles.form} action={dispatch} aria-busy={pending}>
    <TextInput name="amount" label="مبلغ بازپرداخت" required inputMode="numeric" maxLength={18} dir="ltr"
      value={amount} onChange={event => setAmount(event.target.value)} />
    <label>دلیل درخواست
      <textarea className="ds-input" name="reason" required maxLength={500} rows={3} dir="auto"
        value={reason} onChange={event => setReason(event.target.value)} />
    </label>
    {message && <p className="form-error" role="alert">{message}</p>}
    <button className="button button-primary" disabled={pending}>{pending ? 'در حال ثبت…' : 'ثبت درخواست بازپرداخت'}</button>
  </form>;
}
