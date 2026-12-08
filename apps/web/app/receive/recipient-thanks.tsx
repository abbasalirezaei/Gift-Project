'use client';

import { useActionState, useState } from 'react';
import { Button } from '../components';

type Result = { text?: string; error?: string };

export function RecipientThanks({ thanks, send }: { thanks: string | null; send: (text: string) => Promise<Result> }) {
  const [text, setText] = useState('');
  const [result, submit, pending] = useActionState<Result>(async () => send(text).catch(() => ({ error: 'ثبت پیام انجام نشد.' })), {});
  return <section aria-label="تشکر از مشارکت‌کنندگان">
    <h2>تشکر از مشارکت‌کنندگان</h2>
    {thanks || result.text ? <p dir="auto">{thanks ?? result.text}</p> : <form action={submit}>
      <label>پیام تشکر<textarea className="ds-input" required maxLength={1000} rows={4} dir="auto"
        value={text} onChange={event => setText(event.target.value)} /></label>
      <p>این پیام در جشن قابل‌دسترسی برای مخاطبان آن نمایش داده می‌شود و پس از ثبت قابل تغییر نیست.</p>
      <Button type="submit" disabled={pending}>{pending ? 'در حال ثبت…' : 'ثبت پیام تشکر'}</Button>
      {result.error && <p role="alert">{result.error}</p>}
    </form>}
  </section>;
}
