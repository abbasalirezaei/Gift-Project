import { redirect } from 'next/navigation';
import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';
import { formatCreationAmount, type CreationQuote } from '../../../create/quote';

export async function UpgradeOffer({ slug }: { slug: string }) {
  const headers = await sessionHeaders();
  if (!headers) return null;
  const result = await giftApi('owner/celebrations/finalisation/quote?plan=PREMIUM', { headers }).catch(() => null);
  const quote: CreationQuote | null = result?.ok ? (await result.json()).quote : null;
  if (!quote) return <p>پلن پریمیوم فعلاً برای ارتقا عرضه نشده است.</p>;
  const { amount, currency } = quote;
  async function upgrade() {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const response = await giftApi(`owner/celebrations/${encodeURIComponent(slug)}/upgrade`, {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ amount, currency }),
    }).catch(() => null);
    redirect(`/dashboard/manage/${encodeURIComponent(slug)}?result=${response?.ok ? 'saved' : 'error'}`);
  }
  return <form action={upgrade}><p>هزینهٔ ارتقا: {formatCreationAmount(amount, currency)}</p>
    <button type="submit">{amount === '0' ? 'فعال‌سازی پریمیوم' : 'ثبت درخواست ارتقا و ادامهٔ پرداخت'}</button></form>;
}
