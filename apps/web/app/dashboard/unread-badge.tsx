'use client';

import { useEffect, useState } from 'react';
import { translator } from '../account/language';

export function UnreadBadge({ initial, locale }: { initial: number; locale: string }) {
  const [unread, setUnread] = useState(initial);
  useEffect(() => {
    let active = true;
    let pending = false;
    async function refresh() {
      if (document.visibilityState === 'hidden' || pending) return;
      pending = true;
      try {
        const response = await fetch('/dashboard/notifications/unread', { cache: 'no-store' });
        if (!response.ok) return;
        const result = await response.json();
        if (active && Number.isSafeInteger(result.unread)) setUnread(result.unread);
      } catch {
        // Keep the last known count until the next refresh.
      } finally {
        pending = false;
      }
    }
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    void refresh();
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return unread > 0 ? <span className="workspace-unread"
    title={translator(locale)('اعلان خوانده‌نشده', 'Unread notifications')}>{unread.toLocaleString(locale)}</span> : null;
}
