'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '../../components';
import { TextInput } from '../../ui';
import { translator } from '../../account/language';
import { PasswordField } from '../password-field';

const apiOrigin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';

export function ResetForm({ locale }: { locale: string }) {
  const t = translator(locale);
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [resetId, setResetId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [passwordMismatch, setPasswordMismatch] = useState(false);
  const emailField = useRef<HTMLInputElement>(null);
  const codeField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resetId) codeField.current?.focus();
  }, [resetId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const password = fields.get('password');
    if (resetId && password !== fields.get('confirmation')) {
      setError('');
      setPasswordMismatch(true);
      event.currentTarget.querySelector<HTMLInputElement>('[name="confirmation"]')?.focus();
      return;
    }
    const code = String(fields.get('code') ?? '').replace(/[۰-۹٠-٩]/g, digit =>
      String(digit.charCodeAt(0) - (digit >= '۰' ? 0x06f0 : 0x0660)));
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${apiOrigin}/api/auth/password/reset/${resetId ? 'verify' : 'request'}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(resetId ? { email, resetId, code, password } : { email }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(locale === 'fa-IR' && typeof result.message === 'string' && /[\u0600-\u06ff]/.test(result.message)
          ? result.message : response.status === 429
            ? t('کمی بعد دوباره تلاش کنید.', 'Too many attempts. Try again shortly.')
            : resetId && response.status === 401
              ? t('کد بازیابی نامعتبر است یا منقضی شده. کد تازه بگیرید.', 'The recovery code is invalid or expired. Request a new one.')
              : t('درخواست انجام نشد. دوباره تلاش کنید.', 'Could not reset the password. Check your details and try again.'));
      } else if (resetId) {
        router.replace('/login?reset=1');
      } else {
        if (typeof result.resetId === 'string') setResetId(result.resetId);
        else setError(t('درخواست انجام نشد. دوباره تلاش کنید.', 'Could not request a recovery code. Try again.'));
      }
    } catch {
      setError(t('ارتباط با سرور برقرار نشد.', 'Could not connect to the server.'));
    } finally {
      setBusy(false);
    }
  }

  return <form className="auth-form" onSubmit={submit} aria-busy={busy}>
    <TextInput ref={emailField} label={t('ایمیل', 'Email')} type="email" dir="ltr" autoComplete="email" required maxLength={254}
      readOnly={!!resetId || busy} value={email} onChange={(event) => setEmail(event.target.value)} />
    {resetId && <>
      <p role="status" className="form-message">{t('اگر حسابی با این ایمیل وجود داشته باشد، کد بازیابی ارسال می‌شود.', 'If an account exists for this address, a recovery code will be sent.')}</p>
      <TextInput ref={codeField} label={t('کد بازیابی', 'Recovery code')} name="code" dir="ltr" inputMode="numeric"
        autoComplete="one-time-code" required maxLength={6} pattern="[0-9۰-۹٠-٩]{6}" />
      <PasswordField label={t('رمز جدید', 'New password')} locale={locale} name="password" dir="ltr" autoComplete="new-password"
        required minLength={12} maxLength={128} onChange={() => setPasswordMismatch(false)} />
      <PasswordField label={t('تکرار رمز جدید', 'Confirm new password')} locale={locale} name="confirmation" dir="ltr"
        autoComplete="new-password" required minLength={12} maxLength={128} onChange={() => setPasswordMismatch(false)}
        aria-invalid={passwordMismatch || undefined} aria-describedby={passwordMismatch ? 'reset-mismatch' : undefined} />
      {passwordMismatch && <p id="reset-mismatch" role="alert" className="field-error">{t('رمز جدید و تکرار آن یکسان نیستند.', 'The passwords do not match.')}</p>}
    </>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <Button type="submit" className="auth-submit" disabled={busy}>
      {busy ? t('در حال بررسی…', 'Checking…') : resetId ? t('ذخیرهٔ رمز جدید', 'Save new password') : t('دریافت کد بازیابی', 'Get recovery code')}
    </Button>
    {resetId && <button className="text-button" type="button" disabled={busy} onClick={() => {
      setResetId(''); setError(''); setPasswordMismatch(false);
      requestAnimationFrame(() => emailField.current?.focus());
    }}>{t('تغییر ایمیل یا درخواست کد تازه', 'Change email or request a new code')}</button>}
  </form>;
}
