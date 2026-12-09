'use client';

import { ClipboardEvent, FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { translator } from '../account/language';

const apiOrigin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';

type Registration = { id: string; email: string; displayName: string; password: string };

function normalizeDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15));
}

export function RegisterForm({ successHref = '/login?registered=1', locale = 'fa-IR' }: { successHref?: string; locale?: string }) {
  const t = translator(locale);
  const number = new Intl.NumberFormat(locale);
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
  const strengthLabel = !password ? t("هنوز انتخاب نشده", "Enter a password") : strength <= 1 ? t("ضعیف", "Weak") : strength === 2 ? t("متوسط", "Fair") : strength === 3 ? t("خوب", "Good") : t("قوی", "Strong");

  async function requestRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const displayName = String(data.get('displayName') ?? '').trim();
    const email = String(data.get('email') ?? '').trim().toLowerCase();
    const nextPassword = String(data.get('password') ?? '');
    const nextConfirmation = String(data.get('confirmation') ?? '');

    if (!displayName) { setError(t("نام نمایشی را وارد کنید.", "Enter a display name.")); return; }
    if (nextPassword.length < 12) { setError(t("رمز عبور باید حداقل ۱۲ نویسه باشد.", "Use at least 12 characters.")); return; }
    if (nextPassword !== nextConfirmation) { setError(t("تأیید رمز عبور با رمز واردشده یکسان نیست.", "The passwords do not match.")); return; }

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
        setError(locale === 'fa-IR' && typeof result.message === 'string' ? result.message : t("ثبت‌نام کامل نشد. اطلاعات را بررسی کنید.", "Could not register. Check your details."));
        return;
      }
      if (typeof result.registrationId !== 'string') {
        setError(t("درخواست تأیید ثبت‌نام دریافت نشد. دوباره تلاش کنید.", "Could not request verification. Try again."));
        return;
      }
      setRegistration({ id: result.registrationId, email, displayName, password: nextPassword });
      setCode(Array(6).fill(''));
      setStatus(t(`کد تأیید به ${email} ارسال شد.`, `Verification code sent to ${email}.`));
      setSeconds(60);
      setStep(2);
    } catch {
      setError(t("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.", "Could not connect. Try again."));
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
        setError(locale === 'fa-IR' && typeof result.message === 'string' ? result.message : t("ارسال مجدد کد انجام نشد.", "Could not resend the code."));
        return;
      }
      if (typeof result.registrationId === 'string') setRegistration({ ...registration, id: result.registrationId });
      setStatus(t("کد جدید برای ایمیلت ارسال شد.", "A new code was sent to your email."));
      setSeconds(60);
      setCode(Array(6).fill(''));
    } catch {
      setError(t("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.", "Could not connect. Try again."));
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!registration || busy) return;
    const value = normalizeDigits(code.join(''));
    if (!/^\d{6}$/.test(value)) { setError(t("هرشش رقم کد تأیید را وارد کنید.", "Enter all six digits.")); return; }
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
        setError(locale === 'fa-IR' && typeof result.message === 'string' ? result.message : t("کد تأیید نامعتبر است یا منقضی شده.", "The code is invalid or has expired."));
        return;
      }
      router.replace(successHref);
    } catch {
      setError(t("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.", "Could not connect. Try again."));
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
        <div className="register-steps" aria-label={t("مرحله ثبت‌نام", "Registration step")}>
          <span className="complete"><b>{number.format(1)}</b> {t("اطلاعات", "Details")} </span><i /><span className="active" aria-current="step"><b>{number.format(2)}</b> {t("تأیید ایمیل", "Verify email")} </span>
        </div>
        <p className="otp-copy">{t('کد شش‌رقمی ارسال‌شده به', 'Enter the six-digit code sent to')} <bdi dir="ltr">{registration.email}</bdi>{t(' را وارد کن.', '.')}</p>
        <fieldset className="otp-fieldset">
          <legend> {t("کد تأیید شش‌رقمی", "Six-digit verification code")} </legend>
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
                aria-label={t(`رقم ${index + 1} از ۶`, `Digit ${index + 1} of 6`)}
                maxLength={1}
              />
            ))}
          </div>
        </fieldset>
        {status && <p className="form-message" role="status">{status}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={busy}>
          {busy ? t("در حال تأیید…", "Verifying…") : t("تأیید و تکمیل ثبت‌نام", "Verify and create account")}
        </button>
        <div className="otp-actions">
          <button type="button" className="text-button" onClick={() => { setStep(1); setError(''); setStatus(''); }} disabled={busy}> {t("بازگشت و ویرایش", "Back and edit")} </button>
          <button type="button" className="text-button" onClick={resendCode} disabled={busy || seconds > 0}>
            {seconds > 0 ? t(`ارسال مجدد تا ${number.format(seconds)} ثانیه`, `Resend in ${seconds} seconds`) : t("ارسال مجدد کد", "Resend code")}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className="auth-form register-form" onSubmit={requestRegistration} aria-busy={busy}>
      <div className="register-steps" aria-label={t("مرحله ثبت‌نام", "Registration step")}>
        <span className="active" aria-current="step"><b>{number.format(1)}</b> {t("اطلاعات", "Details")} </span><i /><span><b>{number.format(2)}</b> {t("تأیید ایمیل", "Verify email")} </span>
      </div>
      <label htmlFor="registration-name"> {t("نام نمایشی", "Display name")} </label>
      <input id="registration-name" name="displayName" autoComplete="name" required maxLength={100}
        defaultValue={registration?.displayName} placeholder={t("مثلاً سارا احمدی", "For example, Sara Ahmadi")} />
      <label htmlFor="registration-email"> {t("ایمیل", "Email")} </label>
      <input id="registration-email" name="email" type="email" dir="ltr" autoComplete="email" required maxLength={254}
        defaultValue={registration?.email} placeholder="you@example.com" />
      <label htmlFor="registration-password"> {t("رمز عبور", "Password")} </label>
      <div className="password-control">
        <input id="registration-password" name="password" type={showPassword ? 'text' : 'password'} dir="ltr"
          required minLength={12} maxLength={128} value={password} onChange={event => setPassword(event.target.value)}
          autoComplete="new-password" aria-describedby="password-strength" />
        <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? t("پنهان کردن رمز", "Hide password") : t("نمایش رمز", "Show password")}>
          {showPassword ? t("پنهان", "Hide") : t("نمایش", "Show")}
        </button>
      </div>
      <div className="password-strength" id="password-strength">
        <div className="strength-bars" aria-hidden="true">{[1, 2, 3, 4].map(bar => <span key={bar} className={strength >= bar ? `level-${strength}` : ''} />)}</div>
        <small> {t("قدرت رمز:", "Password strength:")} <b>{strengthLabel}</b></small>
      </div>
      <label htmlFor="registration-confirmation"> {t("تأیید رمز عبور", "Confirm password")} </label>
      <div className="password-control">
        <input id="registration-confirmation" name="confirmation" type={showConfirmation ? 'text' : 'password'} dir="ltr"
          required minLength={12} maxLength={128} value={confirmation} onChange={event => setConfirmation(event.target.value)}
          autoComplete="new-password" aria-invalid={confirmation.length > 0 && confirmation !== password}
          aria-describedby={confirmation && confirmation !== password ? 'register-password-mismatch' : undefined} />
        <button type="button" onClick={() => setShowConfirmation(value => !value)} aria-label={showConfirmation ? t("پنهان کردن تأیید رمز", "Hide password confirmation") : t("نمایش تأیید رمز", "Show password confirmation")}>
          {showConfirmation ? t("پنهان", "Hide") : t("نمایش", "Show")}
        </button>
      </div>
      {confirmation && confirmation !== password && <small id="register-password-mismatch" className="field-error"> {t("رمزها یکسان نیستند.", "The passwords do not match.")} </small>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary auth-submit" type="submit" disabled={busy}>
        {busy ? t("در حال ارسال…", "Sending…") : t("دریافت کد تأیید", "Get verification code")}
      </button>
      <p className="auth-note"> {t("با ادامه دادن، ساختن حساب و هدیه‌های هم‌هدیه را به‌عنوان بخشی از تجربهٔ شما آغاز می‌کنیم.", "Continue to create your Ham-Hediye account.")} </p>
    </form>
  );
}
