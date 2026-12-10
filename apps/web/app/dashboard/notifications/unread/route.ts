import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';

export async function GET() {
  const headers = await sessionHeaders();
  if (!headers) return new Response(null, { status: 401 });
  const response = await giftApi('notifications/unread', { headers }).catch(() => null);
  if (!response?.ok) return new Response(null, { status: response?.status === 401 ? 401 : 503 });
  return Response.json(await response.json(), { headers: { 'Cache-Control': 'private, no-store' } });
}
