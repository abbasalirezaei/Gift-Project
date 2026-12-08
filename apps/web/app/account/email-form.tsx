'use client';

import { useActionState } from 'react';
import { Button } from '../components';
import { updateAccountEmail } from './email-actions';
import { translator } from './language';

export function AccountEmailForm({ locale }: { locale: string }) {
  const t = translator(locale);
  const [state, action, pending] = useActionState(updateAccountEmail, {});
  return <details className="account-email-change">
    <summary>{t('تغییر ایمیل', 'Change email')}</summary>
    <form className="dashboard-form" action={action}>
      {state.id ? <>
        <p role="status">{t('کد تأیید ارسال شد به ', 'Verification code sent to ')}<bdi>{state.email}</bdi>. {t('پس از تغییر ایمیل دوباره وارد می‌شوید.', 'Sign in again after changing your email.')}</p>
        <label>{t('کد تأیید', 'Verification code')}<input name="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} /></label>
      </> : <>
        <label>{t('ایمیل جدید', 'New email')}<input name="email" dir="ltr" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>{t('رمز فعلی', 'Current password')}<input name="password" type="password" autoComplete="current-password" required maxLength={128} /></label>
      </>}
      {state.error && <p role="alert">{t(state.error, 'Could not change your email. Check your details and try again.')}</p>}
      <div className="account-actions">
        <Button type="submit" variant="secondary" disabled={pending}>{state.id ? t('تأیید ایمیل جدید', 'Verify new email') : t('ارسال کد تأیید', 'Send verification code')}</Button>
        {state.id && <Button type="submit" variant="secondary" formNoValidate name="intent" value="restart" disabled={pending}>{t('ویرایش ایمیل', 'Edit email')}</Button>}
      </div>
    </form>
  </details>;
}
