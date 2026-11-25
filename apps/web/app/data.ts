export interface Celebration {
  slug: string;
  title: string;
  description: string | null;
  cardTheme?: string;
  occasion?: 'BIRTHDAY' | 'WEDDING' | 'ANNIVERSARY' | 'GRADUATION' | 'OTHER';
  beneficiary: { displayName: string } | null;
}

export function giftApi(path: string, options?: RequestInit) {
  const origin = process.env.GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';
  return fetch(new URL('/api/' + path, origin), { ...options, cache: 'no-store', signal: AbortSignal.timeout(5000) });
}
