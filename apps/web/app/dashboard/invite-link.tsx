'use client';

import { useState } from 'react';

export function InviteLink({ slug }: { slug: string }) {
  const [feedback, setFeedback] = useState('');
  const [manualUrl, setManualUrl] = useState('');

  async function copy() {
    const url = new URL('/celebrations/' + encodeURIComponent(slug), window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setManualUrl('');
      setFeedback('پیوند دعوت کپی شد.');
    } catch {
      setManualUrl(url);
      setFeedback('پیوند را از کادر زیر کپی کنید.');
    }
  }

  return <div className="invite-link">
    <button type="button" onClick={copy}>کپی پیوند دعوت</button>
    <span role="status">{feedback}</span>
    {manualUrl && <input aria-label="پیوند دعوت" dir="ltr" readOnly value={manualUrl} onFocus={event => event.target.select()} />}
  </div>;
}
