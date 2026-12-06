'use client';

import { useState } from 'react';
import { useToast } from '../ui';

export function InviteLink({ slug }: { slug: string }) {
  const { notify } = useToast();
  const [feedback, setFeedback] = useState('');
  const [manualUrl, setManualUrl] = useState('');

  async function copy() {
    const url = new URL('/celebrations/' + encodeURIComponent(slug), window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setManualUrl('');
      setFeedback('پیوند دعوت کپی شد.');
      notify('پیوند دعوت کپی شد.', 'success');
    } catch {
      setManualUrl(url);
      setFeedback('پیوند را از کادر زیر کپی کنید.');
      notify('کپی خودکار در دسترس نیست؛ پیوند را از کادر زیر بردارید.', 'info');
    }
  }

  return <div className="invite-link">
    <button type="button" onClick={copy}>کپی پیوند دعوت</button>
    <span>{feedback}</span>
    {manualUrl && <input aria-label="پیوند دعوت" dir="ltr" readOnly value={manualUrl} onFocus={event => event.target.select()} />}
  </div>;
}
