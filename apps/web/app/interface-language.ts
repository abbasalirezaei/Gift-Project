import { giftApi } from './data';
import { cookies } from 'next/headers';

export const languageCookie = 'gift_locale';

export async function browserLanguage() {
  return (await cookies()).get(languageCookie)?.value === 'en-US' ? 'en-US' : 'fa-IR';
}

export async function interfaceLanguage(headers: HeadersInit) {
  const response = await giftApi('account/preferences', { headers }).catch(() => null);
  const preferences = response?.ok ? await response.json().catch(() => null) : null;
  return preferences?.preferredLocale === 'en-US' ? 'en-US' : 'fa-IR';
}
