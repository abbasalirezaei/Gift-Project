import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../../data';
import Link from 'next/link';
import { AuthShell } from '../../login/auth-shell';
import { browserLanguage } from '../../interface-language';
import { translator } from '../../account/language';

export const metadata = { title: 'پیوند اشتراک جشن | هم‌هدیه', robots: { index: false }, referrer: 'no-referrer' as const };

export default async function ResolveShare({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) notFound();
  const response = await giftApi('share-links/validate', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }),
  }).catch(() => null);
  if (response?.status === 404) notFound();
  if (!response?.ok) {
    const locale = await browserLanguage();
    const t = translator(locale);
    return <AuthShell locale={locale} title={t('بررسی پیوند موقتاً ممکن نیست', 'Could not check the link')}>
      <Link className="button button-secondary" href={`/share/${token}`}>{t('تلاش دوباره', 'Try again')}</Link>
    </AuthShell>;
  }
  const { slug } = await response.json() as { slug: string };
  redirect(`/celebrations/${encodeURIComponent(slug)}`);
}
