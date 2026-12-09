'use client';

import './card.css';

import { translator } from '../account/language';
import { useActionState, useEffect, useState } from 'react';
import { messageColors, messageFontOptions, messageFonts } from '@gift/shared';
import { Dropdown, TextInput } from '../ui';
import { MediaUpload } from '../media/upload';
import { sendMessage } from './send-message';

export function MessageForm({ slug, requireEmail, allowsAnonymous, allowsPrivate, signature = false, canAttach = false, locale = "fa-IR" }: {
  slug: string; requireEmail: boolean; allowsAnonymous: boolean; allowsPrivate: boolean; signature?: boolean; canAttach?: boolean; locale?: string;
}) {
  const t = translator(locale);
  const [anonymous, setAnonymous] = useState(false);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [color, setColor] = useState<keyof typeof messageColors>('ink');
  const [font, setFont] = useState<keyof typeof messageFonts>('standard');
  const [requestId, setRequestId] = useState('');
  const [mediaId, setMediaId] = useState('');
  useEffect(() => { setRequestId(crypto.randomUUID()); }, []);
  const [status, submit, pending] = useActionState(sendMessage.bind(null, slug), '');
  return <section className="guest-message" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <h2>{signature ? t("امضای کارت", "Sign the card") : t("پیام تبریک شما", "Your message")}</h2>
    <form action={submit}>
      <input type="hidden" name="kind" value={signature ? 'SIGNATURE' : 'MESSAGE'} />
      <input type="hidden" name="requestId" value={requestId} />
      {canAttach && !anonymous && <>
        <input type="hidden" name="mediaId" value={mediaId} />
        <details><summary> {t("پیوست تصویر", "Attach an image")} </summary>
          <MediaUpload onUploaded={setMediaId} />
          {mediaId && <button className="button" type="button" onClick={() => setMediaId('')}> {t("برداشتن پیوست", "Remove attachment")} </button>}
        </details>
      </>}
      {allowsAnonymous && !signature && <label className="guest-toggle"><input type="checkbox" name="anonymous" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} /> {t("ثبت ناشناس", "Post anonymously")} </label>}
      {!anonymous && <TextInput label={signature ? t("نام امضاکننده", "Signer's name") : t("نام شما", "Your name")} name="name" autoComplete="name" required maxLength={100} value={name} onChange={e => setName(e.target.value)} />}
      <label> {t("نمایش پیام", "Message visibility")} <select name="visibility" defaultValue={allowsPrivate ? 'PRIVATE_TO_HOST' : 'PUBLIC'}>
        {allowsPrivate && <option value="PRIVATE_TO_HOST"> {t("خصوصی، فقط برای میزبان", "Private to the host")} </option>}
        <option value="PUBLIC"> {t("قابل مشاهده برای همراهان جشن", "Visible to celebration participants")} </option>
      </select></label>
      {requireEmail && <label> {t("ایمیل", "Email")} <input name="email" dir="ltr" type="email" autoComplete="email" required maxLength={254} /></label>}
      <label>{signature ? t("یادداشت اختیاری", "Optional note") : t("متن پیام", "Message text")}<textarea name="text" dir="auto" style={{ fontFamily: messageFonts[font] }} rows={4} required={!signature} maxLength={1000} value={text} onChange={e => setText(e.target.value)} /></label>
      <div role="group" aria-label={t("افزودن ایموجی", "Add an emoji")}>
        {['🎉', '💐', '❤️'].map(emoji => <button key={emoji} type="button" className="button" onClick={() => setText(current => current.length + emoji.length <= 1000 ? current + emoji : current)}>{emoji}</button>)}
      </div>
      <Dropdown label={t("رنگ پیام", "Message color")} name="color" value={color} onChange={e => setColor(e.target.value as typeof color)}>
        <option value="ink"> {t("تیره", "Ink")} </option><option value="plum"> {t("ارغوانی", "Plum")} </option><option value="teal"> {t("سبزآبی", "Teal")} </option>
      </Dropdown>
      <Dropdown label={t("قلم پیام", "Message font")} name="font" value={font} onChange={e => setFont(e.target.value as typeof font)}>
        {messageFontOptions.map(option => <option key={option.id} value={option.id}>{t(option.label, option.englishLabel)}</option>)}
      </Dropdown>
      <figure className="ds-card">
        <figcaption>{t("پیش‌نمایش", "Preview")} · {anonymous ? t("ناشناس", "Anonymous") : name || t("نام شما", "Your name")}</figcaption>
        <p dir="auto" style={{ color: messageColors[color], fontFamily: messageFonts[font], whiteSpace: 'pre-wrap' }}>{text || (signature ? t("امضای کارت", "Sign the card") : t("متن پیام شما", "Your message text"))}</p>
      </figure>
      {status && <p role="alert">{status}</p>}
      <button className="button button-primary" disabled={pending || !requestId}>{pending ? t("در حال ثبت…", "Submitting…") : signature ? t("ثبت امضا", "Submit signature") : t("ثبت پیام تبریک", "Post message")}</button>
    </form>
  </section>;
}
