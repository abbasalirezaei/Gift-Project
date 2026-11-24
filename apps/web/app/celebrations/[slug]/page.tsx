import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi, type Celebration } from '../../data';

export const dynamic = 'force-dynamic';

export default async function CelebrationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const response = await giftApi('celebrations/' + encodeURIComponent(slug)).catch(() => null);
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main><Link href="/">جشن‌های عمومی</Link><p role="status">دسترسی به جشن موقتاً برقرار نیست.</p></main>;
  const celebration: Celebration = await response.json();
  return <main>
    <header><Link href="/">جشن‌های عمومی</Link><h1>{celebration.title}</h1>
      {celebration.beneficiary && <p>برای {celebration.beneficiary.displayName}</p>}
    </header>
    {celebration.description && <p>{celebration.description}</p>}
  </main>;
}
