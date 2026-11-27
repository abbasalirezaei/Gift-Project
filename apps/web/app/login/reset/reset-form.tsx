'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '../../components';
import { TextInput } from '../../ui';

const apiOrigin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';

export function ResetForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [resetId, setResetId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const password = fields.get('password');
    if (resetId && password !== fields.get('confirmation')) {
      setError('رمز جدید و تکرار آن یکسان نیستند.');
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
        setError(typeof result.message === 'string' && /[\u0600-\u06ff]/.test(result.message) ? result.message : 'درخواست انجام نشد. دوباره تلاش کنید.');
      } else if (resetId) {
        router.replace('/login?reset=1');
      } else {
        setResetId(result.resetId);
      }
    } catch {
      setError('ارتباط با سرور برقرار نشد.');
    } finally {
      setBusy(false);
    }
  }

  return <form className="auth-form" onSubmit={submit}>
    <TextInput label="ایمیل" type="email" dir="ltr" autoComplete="email" required maxLength={254}
      readOnly={!!resetId || busy} value={email} onChange={(event) => setEmail(event.target.value)} />
    {resetId && <>
      <p role="status" className="form-message">اگر حسابی با این ایمیل وجود داشته باشد، کد بازیابی ارسال می‌شود.</p>
      <TextInput label="کد بازیابی" name="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} />
      <TextInput label="رمز جدید" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} />
      <TextInput label="تکرار رمز جدید" name="confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={128} />
    </>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <Button type="submit" className="auth-submit" disabled={busy}>{resetId ? 'ذخیرهٔ رمز جدید' : 'دریافت کد بازیابی'}</Button>
    {resetId && <button className="text-button" type="button" disabled={busy} onClick={() => { setResetId(''); setError(''); }}>تغییر ایمیل یا درخواست کد تازه</button>}
  </form>;
}
