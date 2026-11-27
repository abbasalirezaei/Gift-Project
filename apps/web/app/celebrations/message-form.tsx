'use client';

import { useActionState, useState } from 'react';
import { sendMessage } from './send-message';

export function MessageForm({ slug, requireEmail, allowsAnonymous, allowsPrivate }: {
  slug: string; requireEmail: boolean; allowsAnonymous: boolean; allowsPrivate: boolean;
}) {
  const [anonymous, setAnonymous] = useState(false);
  const [status, submit, pending] = useActionState(sendMessage.bind(null, slug), '');
  if (status === 'sent') return <p role="status">پیام تبریک شما ثبت شد.</p>;
  return <section className="guest-message">
    <h2>پیام تبریک شما</h2>
    <form action={submit}>
      {allowsAnonymous && <label><input type="checkbox" name="anonymous" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} /> ثبت ناشناس</label>}
      {!anonymous && <label>نام شما<input name="name" autoComplete="name" required maxLength={100} /></label>}
      <label>نمایش پیام<select name="visibility" defaultValue={allowsPrivate ? 'PRIVATE_TO_HOST' : 'PUBLIC'}>
        {allowsPrivate && <option value="PRIVATE_TO_HOST">خصوصی، فقط برای میزبان</option>}
        <option value="PUBLIC">قابل مشاهده برای همراهان جشن</option>
      </select></label>
      {requireEmail && <label>ایمیل<input name="email" dir="ltr" type="email" autoComplete="email" required maxLength={254} /></label>}
      <label>متن پیام<textarea name="text" rows={4} required maxLength={1000} /></label>
      {status && <p role="alert">{status}</p>}
      <button className="button button-primary" disabled={pending}>{pending ? 'در حال ثبت…' : 'ثبت پیام تبریک'}</button>
    </form>
  </section>;
}
