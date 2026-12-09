'use client';

import { translator } from '../account/language';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '../components';
import { TextInput } from '../ui';

const apiOrigin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';

export function LoginForm({ destination = '/dashboard', locale = 'fa-IR' }: { destination?: string; locale?: string }) {
  const english = locale === 'en-US';
  const t = translator(locale);
  const router = useRouter();
  const emailInput = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (step === 'code' && !busy) document.getElementById('code')?.focus();
  }, [step, busy]);

  function errorMessage(value: unknown, fallback: string) {
    if (english) return 'Could not confirm your sign-in. Check your details and try again.';
    if (typeof value === 'string' && /[\u0600-\u06ff]/.test(value)) return value;
    if (Array.isArray(value)) {
      const text = value.filter((item): item is string => typeof item === 'string').join('، ');
      if (text && /[\u0600-\u06ff]/.test(text)) return text;
    }
    return fallback;
  }

  function editEmail() {
    if (busy) return;
    setStep('email'); setCode(''); setMessage(''); setError('');
    requestAnimationFrame(() => emailInput.current?.focus());
  }

  async function requestCode(event: FormEvent) {
    if (busy) { event.preventDefault(); return; }
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch(`${apiOrigin}/api/auth/email/request`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(errorMessage(body.message, 'ارسال کد انجام نشد. کمی بعد دوباره تلاش کنید.'));
      setStep('code');
      setMessage(english ? 'If the address is valid, a sign-in code has been sent.'
        : body.developmentDelivery ? 'حالت توسعه فعال است؛ کد در خروجی API نمایش داده شده.' : 'اگر ایمیل معتبر باشد، کد ورود برایت ارسال شده است.');
    } catch (cause) { setError(errorMessage(cause instanceof Error ? cause.message : cause, 'ارتباط با سرور برقرار نشد.')); }
    finally { setBusy(false); }
  }

  async function verifyCode(event: FormEvent) {
    if (busy) { event.preventDefault(); return; }
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch(`${apiOrigin}/api/auth/email/verify`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, code }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(errorMessage(body.message, 'کد تأیید نشد. ممکن است منقضی شده باشد.'));
      router.replace(destination);
    } catch (cause) { setError(errorMessage(cause instanceof Error ? cause.message : cause, 'ارتباط با سرور برقرار نشد.')); }
    finally { setBusy(false); }
  }

  return <form className="auth-form" onSubmit={step === 'email' ? requestCode : verifyCode} aria-busy={busy}>
    <TextInput ref={emailInput} label={english ? 'Email' : 'ایمیل'} id="email" type="email" dir="ltr" autoComplete="email" required disabled={step === 'code' || busy} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
    {step === 'code' && <><div className="code-label"><label htmlFor="code">{english ? "Sign-in code" : "کد ورود"}</label><button type="button" disabled={busy} onClick={editEmail}>{english ? "Change email" : "تغییر ایمیل"}</button></div><input id="code" className="code-input" dir="ltr" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9۰-۹]{6}" maxLength={6} required autoFocus disabled={busy} value={code} onChange={(event) => setCode(event.target.value.replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/\D/g, ''))} placeholder="••••••" /></>}
    {message && <p className="form-message" role="status">{message}</p>}
    {error && <div className="form-error" role="alert"><p>{error}</p>{step === 'code' && <button type="button" disabled={busy} onClick={editEmail}>{english ? "Request a new code" : "درخواست کد تازه"}</button>}</div>}
    <Button className="auth-submit" disabled={busy}>{busy ? t('کمی صبر کن…', 'Please wait…') : step === 'email' ? t('ارسال کد ورود', 'Send sign-in code') : t('تأیید و ورود', 'Verify and sign in')}</Button>
  </form>;
}
