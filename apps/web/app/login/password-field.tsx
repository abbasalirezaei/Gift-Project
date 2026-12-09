'use client';

import { useId, useState, type InputHTMLAttributes } from 'react';
import { translator } from '../account/language';

export function PasswordField({ label, locale, id, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string;
  locale: string;
}) {
  const fieldId = useId();
  const [visible, setVisible] = useState(false);
  const t = translator(locale);
  const inputId = id ?? fieldId;

  return <div className="ds-field">
    <label className="ds-label" htmlFor={inputId}>{label}</label>
    <div className="password-control">
      <input {...props} id={inputId} type={visible ? 'text' : 'password'} />
      <button type="button" onClick={() => setVisible(value => !value)} aria-pressed={visible}
        aria-label={t('نمایش رمز عبور', 'Show password')} aria-controls={inputId}>
        {visible ? t('پنهان', 'Hide') : t('نمایش', 'Show')}
      </button>
    </div>
  </div>;
}
