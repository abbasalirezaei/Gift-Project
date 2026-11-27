'use client';

import { ClipboardEvent, FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const apiOrigin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';

type Registration = { id: string; email: string; displayName: string; password: string };

function normalizeDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15));
}

export function RegisterForm({ successHref = '/login?registered=1' }: { successHref?: string }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [code, setCode] = useState<string[]>(Array(6).fill(''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [seconds, setSeconds] = useState(0);
  const codeRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setInterval(() => setSeconds(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [seconds]);

  useEffect(() => {
    if (step === 2) codeRefs.current[0]?.focus();
  }, [step]);

  const strength = [
    password.length >= 12,
    /[A-Z]/.test(password) || /[آ-ی]/.test(password),
    /\d/.test(password) || /[۰-۹]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  const strengthLabel = !password ? 'هنوز انتخاب نشده' : strength <= 1 ? 'ضعیف' : strength === 2 ? 'متوسط' : strength === 3 ? 'خوب' : 'قوی';

  async function requestRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const displayName = String(data.get('displayName') ?? '').trim();
    const email = String(data.get('email') ?? '').trim().toLowerCase();
    const nextPassword = String(data.get('password') ?? '');
    const nextConfirmation = String(data.get('confirmation') ?? '');

    if (!displayName) { setError('نام نمایشی را وارد کنید.'); return; }
    if (nextPassword.length < 12) { setError('رمز عبور باید حداقل ۱۲ نویسه باشد.'); return; }
    if (nextPassword !== nextConfirmation) { setError('تأیید رمز عبور با رمز واردشده یکسان نیست.'); return; }

    setBusy(true);
    setError('');
    setStatus('');
    try {
      const response = await fetch(`${apiOrigin}/api/auth/register/request`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ displayName, email, password: nextPassword }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof result.message === 'string' ? result.message : 'ثبت‌نام کامل نشد. اطلاعات را بررسی کنید.');
        return;
      }
      if (typeof result.registrationId !== 'string') {
        setError('درخواست تأیید ثبت‌نام دریافت نشد. دوباره تلاش کنید.');
        return;
      }
      setRegistration({ id: result.registrationId, email, displayName, password: nextPassword });
      setCode(Array(6).fill(''));
      setStatus(`کد تأیید به ${email} ارسال شد.`);
      setSeconds(60);
      setStep(2);
    } catch {
      setError('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    if (!registration || busy || seconds > 0) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const response = await fetch(`${apiOrigin}/api/auth/register/request`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          displayName: registration.displayName,
          email: registration.email,
          password: registration.password,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof result.message === 'string' ? result.message : 'ارسال مجدد کد انجام نشد.');
        return;
      }
      if (typeof result.registrationId === 'string') setRegistration({ ...registration, id: result.registrationId });
      setStatus('کد جدید برای ایمیلت ارسال شد.');
      setSeconds(60);
      setCode(Array(6).fill(''));
    } catch {
      setError('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!registration || busy) return;
    const value = normalizeDigits(code.join(''));
    if (!/^\d{6}$/.test(value)) { setError('هرشش رقم کد تأیید را وارد کنید.'); return; }
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const response = await fetch(`${apiOrigin}/api/auth/register/verify`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ registrationId: registration.id, email: registration.email, code: value }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof result.message === 'string' ? result.message : 'کد تأیید نامعتبر است یا منقضی شده.');
        return;
      }
      router.replace(successHref);
    } catch {
      setError('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  }

  function setOtpDigit(index: number, rawValue: string) {
    const digits = normalizeDigits(rawValue).replace(/\D/g, '').slice(-1);
    setCode(current => current.map((digit, position) => position === index ? digits : digit));
    if (digits && index < 5) codeRefs.current[index + 1]?.focus();
  }

  function handleOtpKey(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && !code[index] && index > 0) codeRefs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < 5) codeRefs.current[index + 1]?.focus();
    if (event.key === 'ArrowLeft' && index > 0) codeRefs.current[index - 1]?.focus();
  }

  function handleOtpPaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const digits = normalizeDigits(event.clipboardData.getData('text')).replace(/\D/g, '').slice(0, 6).split('');
    setCode(current => current.map((_, index) => digits[index] ?? ''));
    codeRefs.current[Math.min(digits.length, 5)]?.focus();
  }

  if (step === 2 && registration) {
    return (
      <form className="auth-form register-form" onSubmit={verify} aria-busy={busy}>
        <div className="register-steps" aria-label="مرحله ثبت‌نام">
          <span className="complete"><b>۱</b> اطلاعات</span><i /><span className="active"><b>۲</b> تأیید ایمیل</span>
        </div>
        <p className="otp-copy">کد شش‌رقمی ارسال‌شده به <bdi dir="ltr">{registration.email}</bdi> را وارد کن.</p>
        <fieldset className="otp-fieldset">
          <legend>کد تأیید شش‌رقمی</legend>
          <div className="otp-grid" dir="ltr" onPaste={handleOtpPaste}>
            {code.map((digit, index) => (
              <input
                key={index}
                ref={element => { codeRefs.current[index] = element; }}
                value={digit}
                onChange={event => setOtpDigit(index, event.target.value)}
                onKeyDown={event => handleOtpKey(index, event)}
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                aria-label={`رقم ${index + 1} از ۶`}
                maxLength={1}
              />
            ))}
          </div>
        </fieldset>
        {status && <p className="form-message" role="status">{status}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={busy}>
          {busy ? 'در حال تأیید…' : 'تأیید و تکمیل ثبت‌نام'}
        </button>
        <div className="otp-actions">
          <button type="button" className="text-button" onClick={() => { setStep(1); setError(''); setStatus(''); }} disabled={busy}>بازگشت و ویرایش</button>
          <button type="button" className="text-button" onClick={resendCode} disabled={busy || seconds > 0}>
            {seconds > 0 ? `ارسال مجدد تا ${seconds} ثانیه` : 'ارسال مجدد کد'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className="auth-form register-form" onSubmit={requestRegistration} aria-busy={busy}>
      <div className="register-steps" aria-label="مرحله ثبت‌نام">
        <span className="active"><b>۱</b> اطلاعات</span><i /><span><b>۲</b> تأیید ایمیل</span>
      </div>
      <label htmlFor="registration-name">نام نمایشی</label>
      <input id="registration-name" name="displayName" autoComplete="name" required maxLength={100} placeholder="مثلاً سارا احمدی" />
      <label htmlFor="registration-email">ایمیل</label>
      <input id="registration-email" name="email" type="email" dir="ltr" autoComplete="email" required maxLength={254} placeholder="you@example.com" />
      <label htmlFor="registration-password">رمز عبور</label>
      <div className="password-control">
        <input id="registration-password" name="password" type={showPassword ? 'text' : 'password'} dir="ltr"
          required minLength={12} maxLength={128} value={password} onChange={event => setPassword(event.target.value)}
          autoComplete="new-password" aria-describedby="password-strength" />
        <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'پنهان کردن رمز' : 'نمایش رمز'}>
          {showPassword ? 'پنهان' : 'نمایش'}
        </button>
      </div>
      <div className="password-strength" id="password-strength">
        <div className="strength-bars" aria-hidden="true">{[1, 2, 3, 4].map(bar => <span key={bar} className={strength >= bar ? `level-${strength}` : ''} />)}</div>
        <small>قدرت رمز: <b>{strengthLabel}</b></small>
      </div>
      <label htmlFor="registration-confirmation">تأیید رمز عبور</label>
      <div className="password-control">
        <input id="registration-confirmation" name="confirmation" type={showConfirmation ? 'text' : 'password'} dir="ltr"
          required minLength={12} maxLength={128} value={confirmation} onChange={event => setConfirmation(event.target.value)}
          autoComplete="new-password" aria-invalid={confirmation.length > 0 && confirmation !== password} />
        <button type="button" onClick={() => setShowConfirmation(value => !value)} aria-label={showConfirmation ? 'پنهان کردن تأیید رمز' : 'نمایش تأیید رمز'}>
          {showConfirmation ? 'پنهان' : 'نمایش'}
        </button>
      </div>
      {confirmation && confirmation !== password && <small className="field-error">رمزها یکسان نیستند.</small>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary auth-submit" type="submit" disabled={busy}>
        {busy ? 'در حال ارسال…' : 'دریافت کد تأیید'}
      </button>
      <p className="auth-note">با ادامه دادن، ساختن حساب و هدیه‌های هم‌هدیه را به‌عنوان بخشی از تجربهٔ شما آغاز می‌کنیم.</p>
    </form>
  );
}
