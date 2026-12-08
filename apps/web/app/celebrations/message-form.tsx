'use client';

import { useActionState, useEffect, useState } from 'react';
import { messageColors, messageFontOptions, messageFonts } from '@gift/shared';
import { Dropdown, TextInput } from '../ui';
import { MediaUpload } from '../media/upload';
import { sendMessage } from './send-message';

export function MessageForm({ slug, requireEmail, allowsAnonymous, allowsPrivate, signature = false, canAttach = false }: {
  slug: string; requireEmail: boolean; allowsAnonymous: boolean; allowsPrivate: boolean; signature?: boolean; canAttach?: boolean;
}) {
  const [anonymous, setAnonymous] = useState(false);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [color, setColor] = useState<keyof typeof messageColors>('ink');
  const [font, setFont] = useState<keyof typeof messageFonts>('standard');
  const [requestId, setRequestId] = useState('');
  const [mediaId, setMediaId] = useState('');
  useEffect(() => { setRequestId(crypto.randomUUID()); }, []);
  const [status, submit, pending] = useActionState(sendMessage.bind(null, slug), '');
  return <section className="guest-message">
    <h2>{signature ? 'امضای کارت' : 'پیام تبریک شما'}</h2>
    <form action={submit}>
      <input type="hidden" name="kind" value={signature ? 'SIGNATURE' : 'MESSAGE'} />
      <input type="hidden" name="requestId" value={requestId} />
      {canAttach && !anonymous && <>
        <input type="hidden" name="mediaId" value={mediaId} />
        <details><summary>پیوست تصویر</summary>
          <MediaUpload onUploaded={setMediaId} />
          {mediaId && <button className="button" type="button" onClick={() => setMediaId('')}>برداشتن پیوست</button>}
        </details>
      </>}
      {allowsAnonymous && !signature && <label><input type="checkbox" name="anonymous" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} /> ثبت ناشناس</label>}
      {!anonymous && <TextInput label={signature ? 'نام امضاکننده' : 'نام شما'} name="name" autoComplete="name" required maxLength={100} value={name} onChange={e => setName(e.target.value)} />}
      <label>نمایش پیام<select name="visibility" defaultValue={allowsPrivate ? 'PRIVATE_TO_HOST' : 'PUBLIC'}>
        {allowsPrivate && <option value="PRIVATE_TO_HOST">خصوصی، فقط برای میزبان</option>}
        <option value="PUBLIC">قابل مشاهده برای همراهان جشن</option>
      </select></label>
      {requireEmail && <label>ایمیل<input name="email" dir="ltr" type="email" autoComplete="email" required maxLength={254} /></label>}
      <label>{signature ? 'یادداشت اختیاری' : 'متن پیام'}<textarea name="text" dir="auto" style={{ fontFamily: messageFonts[font] }} rows={4} required={!signature} maxLength={1000} value={text} onChange={e => setText(e.target.value)} /></label>
      <div role="group" aria-label="افزودن ایموجی">
        {['🎉', '💐', '❤️'].map(emoji => <button key={emoji} type="button" className="button" onClick={() => setText(current => current.length + emoji.length <= 1000 ? current + emoji : current)}>{emoji}</button>)}
      </div>
      <Dropdown label="رنگ پیام" name="color" value={color} onChange={e => setColor(e.target.value as typeof color)}>
        <option value="ink">تیره</option><option value="plum">ارغوانی</option><option value="teal">سبزآبی</option>
      </Dropdown>
      <Dropdown label="قلم پیام" name="font" value={font} onChange={e => setFont(e.target.value as typeof font)}>
        {messageFontOptions.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
      </Dropdown>
      <figure className="ds-card">
        <figcaption>پیش‌نمایش · {anonymous ? 'ناشناس' : name || 'نام شما'}</figcaption>
        <p dir="auto" style={{ color: messageColors[color], fontFamily: messageFonts[font], whiteSpace: 'pre-wrap' }}>{text || (signature ? 'امضای کارت' : 'متن پیام شما')}</p>
      </figure>
      {status && <p role="alert">{status}</p>}
      <button className="button button-primary" disabled={pending || !requestId}>{pending ? 'در حال ثبت…' : signature ? 'ثبت امضا' : 'ثبت پیام تبریک'}</button>
    </form>
  </section>;
}
