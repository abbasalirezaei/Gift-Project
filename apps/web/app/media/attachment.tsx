'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MediaUpload } from './upload';

export function MediaAttachment({ slug }: { slug?: string }) {
  const router = useRouter();
  const [id, setId] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save(mediaId: string | null) {
    setBusy(true);
    setFailed(false);
    const origin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';
    const path = slug ? `celebrations/${encodeURIComponent(slug)}/cover` : 'avatar';
    try {
      const response = await fetch(new URL(`/api/media/${path}`, origin), {
        method: 'POST', credentials: 'include', signal: AbortSignal.timeout(10_000),
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mediaId }),
      });
      if (!response.ok) throw new Error();
      setStatus(mediaId ? 'تصویر ذخیره شد.' : 'تصویر از این بخش برداشته شد.');
      router.refresh();
    } catch {
      setFailed(true);
      setStatus('تغییر تصویر انجام نشد.');
    } finally { setBusy(false); }
  }
  return <section className="auth-form">
    <MediaUpload onUploaded={setId} />
    <button className="button button-primary" type="button" disabled={!id || busy} onClick={() => save(id)}>انتخاب به‌عنوان {slug ? 'جلد جشن' : 'عکس پروفایل'}</button>
    <button className="button" type="button" disabled={busy} onClick={() => save(null)}>برداشتن تصویر فعلی</button>
    {status && <p role={failed ? 'alert' : 'status'}>{status}</p>}
  </section>;
}
