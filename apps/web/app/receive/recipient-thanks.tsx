'use client';

import { translator } from '../account/language';
import { useInterfaceLanguage } from '../interface-language-context';

import { useActionState, useState } from 'react';
import { Button } from '../components';

type Result = { text?: string; error?: string };

export function RecipientThanks({ thanks, send }: { thanks: string | null; send: (text: string) => Promise<Result> }) {
  const t = translator(useInterfaceLanguage());
  const [text, setText] = useState('');
  const [result, submit, pending] = useActionState<Result>(async () => send(text).catch(() => ({ error: t("ثبت پیام انجام نشد.", "Could not save your message.") })), {});
  return <section aria-label={t("تشکر از مشارکت‌کنندگان", "Thank the contributors")}>
    <h2> {t("تشکر از مشارکت‌کنندگان", "Thank the contributors")} </h2>
    {thanks || result.text ? <p dir="auto">{thanks ?? result.text}</p> : <form action={submit}>
      <label> {t("پیام تشکر", "Thank-you message")} <textarea className="ds-input" required maxLength={1000} rows={4} dir="auto"
        value={text} onChange={event => setText(event.target.value)} /></label>
      <p> {t("این پیام در جشن قابل‌دسترسی برای مخاطبان آن نمایش داده می‌شود و پس از ثبت قابل تغییر نیست.", "People with access to the celebration can see this message. You cannot edit it after submitting it.")} </p>
      <Button type="submit" disabled={pending}>{pending ? t("در حال ثبت…", "Saving…") : t("ثبت پیام تشکر", "Save thank-you message")}</Button>
      {result.error && <p role="alert">{result.error}</p>}
    </form>}
  </section>;
}
