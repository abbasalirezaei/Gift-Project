'use client';

import { useActionState, useState } from 'react';
import { formatGiftAmount } from '../../../create/quote';
import { TextInput } from '../../../ui';
import type { ContributionOptions } from './payment-data';
import styles from './payment.module.css';

type PaymentAction = (previous: string, fields: FormData) => Promise<string>;

export function ContributionForm({ options, action }: { options: ContributionOptions; action: PaymentAction }) {
  const [message, dispatch, pending] = useActionState(action, '');
  const [amount, setAmount] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  return <form className={styles.form} action={dispatch} aria-busy={pending}>
    <TextInput name="amount" label="مبلغ مشارکت" required inputMode="numeric" maxLength={18} dir="ltr"
      hint={`برای نمونه ${formatGiftAmount('1000', options.currency)}.`} value={amount} onChange={event => setAmount(event.target.value)} />
    {options.anonymousAllowed && <label className={styles.checkbox}>
      <input type="checkbox" name="anonymous" checked={anonymous} onChange={event => setAnonymous(event.target.checked)} />
      مشارکت ناشناس
    </label>}
    {!anonymous && <TextInput name="name" label="نام" autoComplete="name" maxLength={100} dir="auto"
      required={options.requireName} value={name} onChange={event => setName(event.target.value)} />}
    <TextInput name="email" label="ایمیل" type="email" autoComplete="email" maxLength={254} dir="ltr"
      required={options.requireEmail} value={email} onChange={event => setEmail(event.target.value)} />
    {!!message && <p className="form-error" role="alert">{message}</p>}
    <button className="button button-primary" disabled={pending}>
      {pending ? 'در حال آماده‌سازی پرداخت…' : 'ادامه به پرداخت آزمایشی'}
    </button>
  </form>;
}

export function SimulationForm({ action }: { action: PaymentAction }) {
  const [message, dispatch, pending] = useActionState(action, '');
  return <form action={dispatch} className={styles.form} aria-busy={pending}>
    <fieldset className={styles.outcomes} disabled={pending}>
      <legend>نتیجهٔ آزمایشی را انتخاب کنید</legend>
      <button className="button button-primary" name="outcome" value="SUCCEEDED">شبیه‌سازی پرداخت موفق</button>
      <button className="button button-secondary" name="outcome" value="FAILED">شبیه‌سازی پرداخت ناموفق</button>
      <button className="button button-secondary" name="outcome" value="CANCELLED">لغو پرداخت</button>
    </fieldset>
    {pending && <p role="status">در حال ثبت نتیجه…</p>}
    {!!message && <p className="form-error" role="alert">{message}</p>}
  </form>;
}
