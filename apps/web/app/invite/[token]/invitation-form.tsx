'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { answerInvitation } from './actions';
import { translator } from '../../account/language';

export function InvitationForm({ token, locale }: { token: string; locale: string }) {
  const t = translator(locale);
  const [result, reply, pending] = useActionState(answerInvitation.bind(null, token), '');
  if (result === 'accepted' || result === 'declined') {
    return <>
      <p role="status" className="form-message">{result === 'accepted' ? t('دعوت‌نامه را پذیرفتید.', 'Invitation accepted.') : t('دعوت‌نامه را رد کردید.', 'Invitation declined.')}</p>
      <Link href="/dashboard" className="button button-primary">{t('رفتن به داشبورد', 'Go to dashboard')}</Link>
    </>;
  }
  return <form action={reply} className="auth-form" aria-busy={pending}>
    {result && <p role="alert" className="form-error">{result}</p>}
    <button className="button button-primary" name="choice" value="accept" disabled={pending}>{t('پذیرش دعوت', 'Accept invitation')}</button>
    <button className="button button-secondary" name="choice" value="decline" disabled={pending}>{t('رد دعوت', 'Decline invitation')}</button>
  </form>;
}
