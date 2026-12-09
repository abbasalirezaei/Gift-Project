'use client';

import { useActionState, useEffect, useState } from 'react';
import { changeInvitation } from './actions';

export function InvitationControls({ slug, id, disabled }: { slug: string; id?: string; disabled?: boolean }) {
  const [requestId, setRequestId] = useState('');
  const [state, submit, pending] = useActionState(changeInvitation.bind(null, slug, id ?? null), {});
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!id) setRequestId(crypto.randomUUID()); }, [id, state.ok, state.link]);

  return <div>
    {!disabled && <form action={submit} className="dashboard-form">
      {id ? <div className="manage-links">
        <button className="button" name="action" value="resend" disabled={pending}>ارسال مجدد</button>
        <details className="manage-confirm">
          <summary>لغو دعوت</summary>
          <label><input type="checkbox" name="confirmed" /> لغو این دعوت را تأیید می‌کنم</label>
          <button className="button button-secondary" name="action" value="revoke" disabled={pending}>تأیید لغو دعوت</button>
        </details>
      </div> : <>
        <input name="requestId" type="hidden" value={requestId} />
        <label>ایمیل هم‌مدیر<input name="email" type="email" dir="ltr" maxLength={254} required /></label>
        <button className="button button-primary" disabled={pending || !requestId}>ارسال دعوت</button>
      </>}
    </form>}
    {state.message && <p role={state.ok ? 'status' : 'alert'}>{state.message}</p>}
    {state.link && !disabled && <div>
      <a href={state.link} referrerPolicy="no-referrer">باز کردن لینک دعوت</a>
      <button className="button" type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(new URL(state.link!, location.origin).href);
          setCopied(true);
        } catch { setCopied(false); }
      }}>{copied ? 'لینک کپی شد' : 'کپی لینک'}</button>
    </div>}
  </div>;
}
