'use client';

import { useActionState } from 'react';
import { sendMessage } from './send-message';

export function MessageForm({ slug, requireEmail }: { slug: string; requireEmail: boolean }) {
  const [status, submit, pending] = useActionState(sendMessage.bind(null, slug), '');
  if (status === 'sent') return <p role="status">پیام تبریک شما برای میزبان ثبت شد.</p>;
  return <section className="guest-message">
    <h2>پیام تبریک برای میزبان</h2>
    <form action={submit}>
      <label>نام شما<input name="name" autoComplete="name" required maxLength={100} /></label>
      {requireEmail && <label>ایمیل<input name="email" dir="ltr" type="email" autoComplete="email" required maxLength={254} /></label>}
      <label>پیام خصوصی شما<textarea name="text" rows={4} required maxLength={1000} /></label>
      {status && <p role="alert">{status}</p>}
      <button className="button button-primary" disabled={pending}>{pending ? 'در حال ثبت…' : 'ثبت پیام تبریک'}</button>
    </form>
  </section>;
}
