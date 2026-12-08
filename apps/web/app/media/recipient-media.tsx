'use client';

import { createContext, useContext, type ReactNode } from 'react';

const RecipientMedia = createContext<string | null>(null);

export function RecipientMediaProvider({ token, children }: { token: string; children: ReactNode }) {
  const origin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';
  const base = new URL(`/api/recipient/${encodeURIComponent(token)}/media/`, origin).href;
  return <RecipientMedia.Provider value={base}>{children}</RecipientMedia.Provider>;
}

export function useRecipientMedia() {
  return useContext(RecipientMedia);
}
