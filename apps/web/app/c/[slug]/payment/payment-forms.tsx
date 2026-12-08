'use client';

import { translator } from '../../../account/language';
import { useInterfaceLanguage } from '../../../interface-language-context';

import { useActionState, useState } from 'react';
import { paymentAmount } from './payment-format';
import { TextInput } from '../../../ui';
import type { ContributionOptions } from './payment-data';
import styles from './payment.module.css';

type PaymentAction = (previous: string, fields: FormData) => Promise<string>;

export function ContributionForm({ options, action }: { options: ContributionOptions; action: PaymentAction }) {
  const locale = useInterfaceLanguage();
  const t = translator(locale);
  const [message, dispatch, pending] = useActionState(action, '');
  const [amount, setAmount] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  return <form className={styles.form} action={dispatch} aria-busy={pending}>
    <TextInput name="amount" label={t("مبلغ مشارکت", "Contribution amount")} required inputMode="numeric" maxLength={18} dir="ltr"
      hint={`${t('برای نمونه', 'For example,')} ${paymentAmount('1000', options.currency, locale)}.`} value={amount} onChange={event => setAmount(event.target.value)} />
    {options.anonymousAllowed && <label className={styles.checkbox}>
      <input type="checkbox" name="anonymous" checked={anonymous} onChange={event => setAnonymous(event.target.checked)} /> {t("مشارکت ناشناس", "Contribute anonymously")} </label>}
    {!anonymous && <TextInput name="name" label={t("نام", "Name")} autoComplete="name" maxLength={100} dir="auto"
      required={options.requireName} value={name} onChange={event => setName(event.target.value)} />}
    <TextInput name="email" label={t("ایمیل", "Email")} type="email" autoComplete="email" maxLength={254} dir="ltr"
      required={options.requireEmail} value={email} onChange={event => setEmail(event.target.value)} />
    {!!message && <p className="form-error" role="alert">{message}</p>}
    <button className="button button-primary" disabled={pending}>
      {pending ? t("در حال آماده‌سازی پرداخت…", "Preparing payment…") : t("ادامه به پرداخت آزمایشی", "Continue to test payment")}
    </button>
  </form>;
}

export function SimulationForm({ action }: { action: PaymentAction }) {
  const t = translator(useInterfaceLanguage());
  const [message, dispatch, pending] = useActionState(action, '');
  return <form action={dispatch} className={styles.form} aria-busy={pending}>
    <fieldset className={styles.outcomes} disabled={pending}>
      <legend> {t("نتیجهٔ آزمایشی را انتخاب کنید", "Choose a simulated outcome")} </legend>
      <button className="button button-primary" name="outcome" value="SUCCEEDED"> {t("شبیه‌سازی پرداخت موفق", "Simulate successful payment")} </button>
      <button className="button button-secondary" name="outcome" value="FAILED"> {t("شبیه‌سازی پرداخت ناموفق", "Simulate failed payment")} </button>
      <button className="button button-secondary" name="outcome" value="CANCELLED"> {t("لغو پرداخت", "Cancel payment")} </button>
    </fieldset>
    {pending && <p role="status"> {t("در حال ثبت نتیجه…", "Saving result…")} </p>}
    {!!message && <p className="form-error" role="alert">{message}</p>}
  </form>;
}
