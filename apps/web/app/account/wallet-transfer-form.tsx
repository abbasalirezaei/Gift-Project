'use client';

import { useActionState, useState } from 'react';
import { translator } from './language';

export function WalletTransferForm({ action, locale }: {
  action: (previous: string, form: FormData) => Promise<string>;
  locale: string;
}) {
  const [error, submit, pending] = useActionState(action, '');
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const t = translator(locale);
  return <form className="dashboard-form" action={submit}>
    <label>{t('ایمیل یا شمارهٔ ثبت‌شدهٔ گیرنده', 'Recipient’s registered email or phone')}
      <input className="ds-input" name="recipient" dir="ltr" required maxLength={254} value={recipient} onChange={event => setRecipient(event.target.value)} />
    </label>
    <label>{t('مبلغ به تومان', 'Amount in toman')}
      <input className="ds-input" name="amount" dir="ltr" inputMode="numeric" required maxLength={15} value={amount} onChange={event => setAmount(event.target.value)} />
    </label>
    <label className="wallet-transfer-confirm"><input type="checkbox" name="confirmed" required />
      {t('انتقال این مبلغ به گیرنده را تأیید می‌کنم', 'I confirm this transfer to the recipient')}
    </label>
    {error && <p role="alert" className="form-error">{error}</p>}
    <button className="button button-primary" disabled={pending}>{pending ? t('در حال انتقال…', 'Transferring…') : t('انتقال هدیه', 'Send gift')}</button>
  </form>;
}
