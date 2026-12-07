'use client';

import { useEffect, useRef } from 'react';

const origin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

function getVisitorId(slug: string): string | null {
  try {
    const key = `gift:visitor:${slug}`;
    const prior = localStorage.getItem(key);
    if (prior && uuid.test(prior)) return prior;
    const id = crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  } catch {
    return null;
  }
}

export function CelebrationPageView({ slug }: { slug: string }) {
  const recorded = useRef(false);
  useEffect(() => {
    function record() {
      if (recorded.current || document.visibilityState !== 'visible' || !globalThis.crypto?.randomUUID) return;
      recorded.current = true;
      const body = JSON.stringify({ viewId: crypto.randomUUID(), visitorId: getVisitorId(slug) });
      void fetch(new URL(`/api/celebrations/${encodeURIComponent(slug)}/views`, origin), {
        method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' },
        body, keepalive: true,
      }).catch(() => undefined);
    }
    document.addEventListener('visibilitychange', record);
    record();
    return () => document.removeEventListener('visibilitychange', record);
  }, [slug]);
  return null;
}
