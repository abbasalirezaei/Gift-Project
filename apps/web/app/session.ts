import { cookies } from 'next/headers';
import { giftApi } from './data';

export const sessionCookie = 'gift_session';

export async function sessionHeaders() {
  const token = (await cookies()).get(sessionCookie)?.value;
  return token && /^[A-Za-z0-9_-]{43}$/.test(token)
    ? { cookie: `${sessionCookie}=${token}` }
    : null;
}

export async function hasActiveSession() {
  const headers = await sessionHeaders();
  if (!headers) return false;
  const response = await giftApi('auth/me', { headers }).catch(() => null);
  return response?.ok === true;
}
