'use client';

import { useActionState } from 'react';
import { Button } from '../components';
import { updateAccountEmail } from './email-actions';

export function AccountEmailForm() {
  const [state, action, pending] = useActionState(updateAccountEmail, {});
  return <details className="account-email-change">
    <summary>تغییر ایمیل</summary>
    <form className="dashboard-form" action={action}>
      {state.id ? <>
        <p role="status">کد تأیید به <bdi>{state.email}</bdi> ارسال شد. پس از تغییر ایمیل دوباره وارد می‌شوید.</p>
        <label>کد تأیید<input name="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} /></label>
      </> : <>
        <label>ایمیل جدید<input name="email" dir="ltr" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>رمز فعلی<input name="password" type="password" autoComplete="current-password" required maxLength={128} /></label>
      </>}
      {state.error && <p role="alert">{state.error}</p>}
      <div className="account-actions">
        <Button type="submit" variant="secondary" disabled={pending}>{state.id ? 'تأیید ایمیل جدید' : 'ارسال کد تأیید'}</Button>
        {state.id && <Button type="submit" variant="secondary" formNoValidate name="intent" value="restart" disabled={pending}>ویرایش ایمیل</Button>}
      </div>
    </form>
  </details>;
}
