'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { translator } from '../account/language';
import { PasswordField } from './password-field';

const apiOrigin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';

export function AccountForm({ register = false, destination = '/dashboard', locale = 'fa-IR' }: { register?: boolean; destination?: string; locale?: string }) {
  const t = translator(locale);
  const router = useRouter();
  const [registration, setRegistration] = useState<{ email: string; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email') ?? '').trim();
    let path = 'password/login';
    let payload: Record<string, string> = { email, password: String(data.get('password') ?? '') };
    if (registration) {
      path = 'register/verify';
      const code = String(data.get('code') ?? '').replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) & 15));
      payload = { registrationId: registration.id, email: registration.email, code };
    } else if (register) {
      path = 'register/request';
      payload.displayName = String(data.get('displayName') ?? '').trim();
    }

    setError('');
    setBusy(true);
    try {
      const response = await fetch(`${apiOrigin}/api/auth/${path}`, {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const fallback = response.status === 429 ? 'کمی بعد دوباره تلاش کنید.'
          : register ? 'ثبت‌نام کامل نشد. اطلاعات و کد تأیید را بررسی کنید.' : 'ورود انجام نشد. ایمیل و رمز را بررسی کنید.';
        setError(locale === 'en-US'
          ? response.status === 429 ? 'Too many attempts. Try again shortly.' : 'Could not sign in. Check your email and password.'
          : typeof result.message === 'string' && /[آ-ی]/.test(result.message) ? result.message : fallback);
      } else if (register && !registration) {
        if (typeof result.registrationId !== 'string') {
          setError('درخواست ثبت‌نام تأیید نشد. دوباره تلاش کنید.');
          return;
        }
        setRegistration({ email, id: result.registrationId });
      } else {
        router.replace(register ? '/login?registered=1' : destination);
      }
    } catch {
      setError(t('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.', 'Could not connect. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit} aria-busy={busy}>
      {registration ? <div key="verify" className="auth-form">
        <p role="status">کد تأیید ایمیل <bdi>{registration.email}</bdi> را وارد کنید.</p>
        <label htmlFor="registration-code">کد تأیید شش‌رقمی</label>
        <input id="registration-code" name="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code"
          autoFocus required maxLength={6} pattern="[0-9۰-۹٠-٩]{6}" />
        <button className="text-link" type="button" disabled={busy}
          onClick={() => { setRegistration(null); setError(''); }}>تغییر اطلاعات یا درخواست کد جدید</button>
      </div> : <div key="identity" className="auth-form">
        {register && <>
          <label htmlFor="registration-name">نام نمایشی</label>
          <input id="registration-name" name="displayName" autoComplete="name" required maxLength={100} />
        </>}
        <label htmlFor="account-email">{t('ایمیل', 'Email')}</label>
        <input id="account-email" name="email" type="email" dir="ltr" autoComplete="email" required maxLength={254} />
        <PasswordField id="account-password" label={t('رمز عبور', 'Password')} locale={locale} name="password" dir="ltr" required
          minLength={register ? 12 : undefined} maxLength={128} aria-describedby={register ? 'password-help' : undefined}
          autoComplete={register ? 'new-password' : 'current-password'} />
        {register && <small id="password-help">رمز عبور باید بین ۱۲ تا ۱۲۸ نویسه باشد.</small>}
      </div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary auth-submit" type="submit" disabled={busy}>
        {busy ? t('در حال بررسی…', 'Checking…') : registration ? 'تأیید و تکمیل ثبت‌نام' : register ? 'دریافت کد تأیید' : t('ورود', 'Sign in')}
      </button>
    </form>
  );
}
