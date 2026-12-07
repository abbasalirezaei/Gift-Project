'use client';

import { useActionState, useEffect, useState } from 'react';
import { createShareLink } from './actions';

export function ShareForm({ slug }: { slug: string }) {
  const [id, setId] = useState('');
  const [copied, setCopied] = useState(false);
  const [state, submit, pending] = useActionState(createShareLink.bind(null, slug), {});
  useEffect(() => { setId(crypto.randomUUID()); setCopied(false); }, [state.link]);
  return <div>
    <form action={submit}>
      <input type="hidden" name="requestId" value={id} />
      <button className="button button-primary" disabled={pending || !id}>ساخت پیوند هفت‌روزه</button>
    </form>
    {state.message && <p role="alert">{state.message}</p>}
    {state.link && <p role="status">
      <a href={state.link} referrerPolicy="no-referrer">باز کردن پیوند</a>
      <button className="button" type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(new URL(state.link!, location.origin).href); setCopied(true); }
        catch { setCopied(false); }
      }}>{copied ? 'پیوند کپی شد' : 'کپی پیوند'}</button>
    </p>}
  </div>;
}
