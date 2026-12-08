import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../../../data';
import { participationLogin } from '../../../participation-return';
import { sessionHeaders } from '../../../session';

export type GiftOption = { id: string; title: string; description: string | null };
export type Suggestion = GiftOption & { mine: boolean };
export type SuggestionPage = { items: Suggestion[]; nextCursor: string | null };
export type VoteState = { open: boolean; suggestionId: string | null; selectedGift: GiftOption | null };

export function giftPaths(slug: string, page: 'gift/suggest' | 'vote') {
  const encoded = encodeURIComponent(slug);
  return { base: `/c/${encoded}`, path: `/c/${encoded}/${page}`, endpoint: `celebrations/${encoded}/gift` };
}

export function giftQuery(after?: string, result?: string) {
  const params = new URLSearchParams();
  if (typeof after === 'string') params.set('after', after);
  if (typeof result === 'string') params.set('result', result);
  return params.size ? `?${params}` : '';
}

export async function giftSession(path: string) {
  const headers = await sessionHeaders();
  if (!headers) redirect(participationLogin(path));
  return headers;
}

export async function readParticipantGift<T>(endpoint: string, path: string, headers: HeadersInit): Promise<T | null> {
  const response = await giftApi(endpoint, { headers }).catch(() => null);
  if (response?.status === 401) redirect(participationLogin(path));
  if (response?.status === 404) notFound();
  return response?.ok ? response.json() as Promise<T> : null;
}
