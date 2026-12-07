'use client';

import { useActionState, useEffect, useState } from 'react';
import { Dropdown } from '../../../ui';
import { reportMessage } from './actions';

export function ReportForm({ slug, id }: { slug: string; id: string }) {
  const [requestId, setRequestId] = useState('');
  const [status, submit, pending] = useActionState(reportMessage.bind(null, slug, id), '');
  useEffect(() => { setRequestId(crypto.randomUUID()); }, []);
  if (status === 'sent') return <p role="status">گزارش برای بررسی ثبت شد.</p>;
  return <details>
    <summary>گزارش این پیام</summary>
    <form action={submit} className="auth-form">
      <input type="hidden" name="requestId" value={requestId} />
      <Dropdown label="دلیل گزارش" name="type">
        <option value="INAPPROPRIATE_CONTENT">محتوای نامناسب</option>
        <option value="ABUSE">آزار و توهین</option>
        <option value="SPAM">هرزنامه</option>
        <option value="PRIVACY_VIOLATION">نقض حریم خصوصی</option>
        <option value="OTHER">سایر</option>
      </Dropdown>
      <label>توضیحات اختیاری<textarea name="details" maxLength={1000} rows={3} /></label>
      {status && <p role="alert">{status}</p>}
      <button className="button" disabled={pending || !requestId}>ارسال گزارش</button>
    </form>
  </details>;
}
