import type { Appearance } from './celebrations/appearance';
import type { BoardDocument, CardDocument } from '@gift/shared';

export type CelebrationDesignDocument = { kind: 'CARD'; document: CardDocument } | { kind: 'BOARD'; document: BoardDocument };

export interface Celebration {
  slug: string;
  title: string;
  description: string | null;
  cardTheme?: string;
  coverId?: string | null;
  displayMode?: 'CARD' | 'BOARD';
  appearance?: Appearance;
  publishedDesign?: CelebrationDesignDocument | null;
  thanks?: string | null;
  messagePage?: CelebrationMessagePage;
  gifts?: { currency: string; goal: string | null; total: string | null; recent: { id: string; amount: string }[] } | null;
  occasion?: 'BIRTHDAY' | 'WEDDING' | 'ANNIVERSARY' | 'GRADUATION' | 'OTHER';
  beneficiary: { displayName: string } | null;
}

export interface CelebrationMessagePage {
  items: { id: string; author: string; body: string; isSignature?: boolean; color?: string; font?: string; mediaId?: string }[];
  nextCursor: string | null;
}

export function giftApi(path: string, options?: RequestInit) {
  const origin = process.env.GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';
  return fetch(new URL('/api/' + path, origin), { ...options, cache: 'no-store', signal: AbortSignal.timeout(5000) });
}
