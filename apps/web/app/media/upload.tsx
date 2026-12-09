'use client';

import { useEffect, useRef, useState } from 'react';
import { TextInput } from '../ui';

const origin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';
const accept = 'image/jpeg,image/png,image/webp';

async function mediaPost(path: string, body?: unknown) {
  const response = await fetch(new URL(`/api/media/${path}`, origin), {
    method: 'POST', credentials: 'include', signal: AbortSignal.timeout(12_000),
    ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new Error(response.status === 401 ? 'ابتدا وارد حساب شوید.' : 'درخواست بارگذاری پذیرفته نشد.');
  return response.json();
}

function uploadFile(url: string, headers: Record<string, string>, file: File, progress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.timeout = 90_000;
    for (const [key, value] of Object.entries(headers)) xhr.setRequestHeader(key, value);
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) progress(Math.round(100 * event.loaded / event.total));
    };
    const fail = () => reject(new Error('ارسال فایل به فضای ذخیره‌سازی انجام نشد.'));
    xhr.onerror = xhr.onabort = xhr.ontimeout = fail;
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : fail();
    xhr.send(file);
  });
}

export function MediaUpload({ onUploaded, onBusyChange }: { onUploaded: (id: string) => void; onBusyChange?: (busy: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const selection = useRef<{ id: string; uploaded: boolean } | null>(null);
  const [preview, setPreview] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => { setReady(true); }, []);

  useEffect(() => {
    if (!file) return;
    const src = URL.createObjectURL(file);
    setPreview(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);

  async function submit() {
    if (!file || !selection.current || busy || done) return;
    const item = selection.current;
    setBusy(true);
    onBusyChange?.(true);
    setError('');
    try {
      if (!item.uploaded) {
        setStatus('در حال آماده‌سازی فایل…');
        setProgress(null);
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
        const checksumSha256 = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
        const { uploadUrl, headers } = await mediaPost('upload-request', {
          requestId: item.id, contentType: file.type, sizeBytes: file.size, checksumSha256, originalName: file.name,
        });
        setStatus('در حال بارگذاری…');
        setProgress(0);
        await uploadFile(uploadUrl, headers, file, setProgress);
        item.uploaded = true;
      }
      setStatus('در حال بررسی فایل…');
      await mediaPost(`${item.id}/complete`);
      setStatus('تصویر بارگذاری شد.');
      setDone(true);
      onUploaded(item.id);
    } catch (reason) {
      setStatus('');
      setError(reason instanceof Error ? reason.message : 'بارگذاری انجام نشد.');
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return <section className="ds-card auth-form" aria-label="بارگذاری رسانه" aria-busy={busy}>
    <TextInput label="انتخاب تصویر" hint="JPEG، PNG یا WebP تا ۵ مگابایت" type="file" accept={accept} disabled={!ready || busy}
      onChange={event => {
        const next = event.target.files?.[0] ?? null;
        const valid = next && accept.split(',').includes(next.type) && next.size > 0 && next.size <= 5 * 1024 * 1024 && next.name.length <= 200;
        selection.current = valid ? { id: crypto.randomUUID(), uploaded: false } : null;
        setFile(valid ? next : null);
        setPreview('');
        setProgress(null);
        setStatus('');
        setDone(false);
        setError(next && !valid ? 'نوع یا اندازهٔ تصویر معتبر نیست.' : '');
      }} />
    {preview && <img src={preview} alt="پیش‌نمایش تصویر انتخاب‌شده" style={{ maxWidth: '100%', maxHeight: '16rem', objectFit: 'contain' }} />}
    {progress !== null && <progress aria-label="پیشرفت بارگذاری" max={100} value={progress} />}
    {status && <p role="status">{status}</p>}
    {error && <p role="alert">{error}</p>}
    <button className="button button-primary" type="button" disabled={!file || busy || done} onClick={submit}>بارگذاری تصویر</button>
  </section>;
}
