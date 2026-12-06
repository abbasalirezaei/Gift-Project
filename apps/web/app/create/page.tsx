import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../components';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { creationIntent, selectedCardTheme, selectedDisplayMode } from '../template-selection';
import { CreationWizard } from './wizard';
import type { CreationQuote } from './quote';

export const metadata = { title: 'ساخت کارت | هم‌هدیه' };

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ theme?: string; mode?: string }> }) {
  const { theme, mode } = await searchParams;
  const selectedTheme = selectedCardTheme(theme);
  const selectedMode = selectedDisplayMode(mode);
  const loginHref = `/login?${creationIntent('1', selectedTheme, selectedMode)?.authQuery ?? 'create=1'}`;
  const headers = await sessionHeaders();
  if (!headers) redirect(loginHref);
  const response = await giftApi('auth/me', { headers }).catch(() => null);
  if (response?.status === 401) redirect(loginHref);
  const account = response?.ok ? await response.json().catch(() => null) : null;
  const accountId = account?.user?.id;
  const quotes = typeof accountId === 'string' ? await Promise.all(
    (['CLASSIC', 'PREMIUM'] as const).map(async (plan): Promise<CreationQuote | null> => {
      const result = await giftApi(`owner/celebrations/finalisation/quote?plan=${plan}`, { headers }).catch(() => null);
      if (!result?.ok) return null;
      const data = await result.json().catch(() => null);
      const quote = data?.quote;
      return quote?.code === plan && typeof quote.amount === 'string' && /^\d+$/.test(quote.amount) &&
        typeof quote.currency === 'string' && /^[A-Z]{3}$/.test(quote.currency) ? quote : null;
    }),
  ) : [];

  return (
    <div className="creation-page">
      <header className="creation-header container">
        <Link href="/" aria-label="هم‌هدیه، صفحهٔ اصلی"><Brand /></Link>
        <Link href="/dashboard">بازگشت به داشبورد</Link>
      </header>
      <main className="container">
        <h1>ساخت کارت گروهی</h1>
        {typeof accountId === 'string' ? (
          <CreationWizard key={`${accountId}:${selectedTheme ?? ''}:${selectedMode ?? ''}`} accountId={accountId}
            initialTheme={selectedTheme} initialMode={selectedMode} quotes={quotes.flatMap(quote => quote ? [quote] : [])} />
        ) : <p role="status">فعلاً نمی‌توانیم حساب شما را بررسی کنیم. صفحه را دوباره باز کنید.</p>}
      </main>
    </div>
  );
}
