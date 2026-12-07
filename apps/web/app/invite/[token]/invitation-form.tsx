'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { answerInvitation } from './actions';

export function InvitationForm({ token }: { token: string }) {
  const [result, reply, pending] = useActionState(answerInvitation.bind(null, token), '');
  if (result === 'accepted' || result === 'declined') {
    return <>
      <p role="status">{result === 'accepted' ? 'دعوت‌نامه را پذیرفتید.' : 'دعوت‌نامه را رد کردید.'}</p>
      <Link href="/dashboard" className="text-link">رفتن به داشبورد</Link>
    </>;
  }
  return <form action={reply} className="auth-form" aria-busy={pending}>
    {result && <p role="alert" className="form-error">{result}</p>}
    <button className="button button-primary" name="choice" value="accept" disabled={pending}>پذیرش دعوت</button>
    <button className="button" name="choice" value="decline" disabled={pending}>رد دعوت</button>
  </form>;
}
