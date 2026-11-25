import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CelebrationView } from '../../../celebrations/celebration-view';
import { giftApi, type Celebration } from '../../../data';
import { sessionHeaders } from '../../../session';
import { PublishForm } from '../../publish-form';
import '../../dashboard.css';

export const metadata = { title: 'نمای جشن | هم‌هدیه', robots: { index: false } };

export default async function Preview({ params }: { params: Promise<{ slug: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const { slug } = await params;
  const response = await giftApi('owner/celebrations/' + encodeURIComponent(slug), { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main><Link href="/dashboard">بازگشت به داشبورد</Link><p role="status">نمای جشن موقتاً در دسترس نیست.</p></main>;
  const celebration: Celebration & { status: string } = await response.json();
  const ownerLabel = celebration.status === 'DRAFT' ? 'پیش‌نمایش پیش‌نویس ذخیره‌شده' : 'نمای جشن برای میزبان';
  return (
    <CelebrationView celebration={celebration} ownerLabel={ownerLabel}>
      {celebration.status === 'DRAFT' && <PublishForm slug={slug} />}
    </CelebrationView>
  );
}
