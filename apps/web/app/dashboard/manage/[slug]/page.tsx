import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';
import { formatCreationAmount } from '../../../create/quote';
import '../../dashboard.css';

export default async function ManageCard({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ result?: string }>;
}) {
  const slug = encodeURIComponent((await params).slug);
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const endpoint = `owner/celebrations/${slug}/checkout`;
  const response = await giftApi(endpoint, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main><p role="alert">دریافت اطلاعات جشن ممکن نشد.</p><Link href="/dashboard">داشبورد</Link></main>;
  const { title, purchase } = await response.json() as {
    title: string; purchase: null | { plan: { name: string }; amount: string; currency: string; status: string; testCheckout: boolean };
  };
  async function settle() {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const result = await giftApi(endpoint, { method: 'POST', headers }).catch(() => null);
    redirect(`/dashboard/manage/${slug}?result=${result?.ok ? 'saved' : 'error'}`);
  }
  return <main className="dashboard container" dir="rtl">
    <Link href="/dashboard">همهٔ جشن‌های من</Link>
    <h1>{title}</h1>
    <nav><Link href={`/dashboard/design/${slug}`}>ویرایش طرح</Link> · <Link href={`/dashboard/preview/${slug}`}>پیش‌نمایش جشن</Link></nav>
    <h2>وضعیت پلن</h2>
    <p>{purchase ? `${purchase.plan.name} · ${formatCreationAmount(purchase.amount, purchase.currency)}` : 'کلاسیک · رایگان'}</p>
    {purchase && <p>{purchase.status === 'ACTIVE' ? 'فعال' : purchase.status === 'PENDING' ? 'در انتظار پرداخت' : 'غیرفعال'}</p>}
    {(await searchParams).result === 'error' && <p role="alert">پرداخت تأیید نشد. وضعیت پلن را بررسی کنید.</p>}
    {purchase?.status === 'PENDING' && (purchase.testCheckout
      ? <form action={settle}><button>تکمیل پرداخت آزمایشی</button></form>
      : <p>پرداخت آنلاین فعلاً در دسترس نیست.</p>)}
  </main>;
}
