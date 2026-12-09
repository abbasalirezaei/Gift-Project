import { translator } from '../account/language';
import { browserLanguage, interfaceLanguage } from '../interface-language';
import { InterfaceLanguageProvider } from '../interface-language-context';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../components';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { creationIntent, selectedCardTheme, selectedDisplayMode, selectedTemplateSlug } from '../template-selection';
import { CreationWizard } from './wizard';
import type { CreationQuote } from './quote';

export async function generateMetadata() {
  const headers = await sessionHeaders();
  const locale = headers ? await interfaceLanguage(headers) : await browserLanguage();
  return { title: translator(locale)('ساخت کارت | هم‌هدیه', 'Create a card | Hamhediyeh') };
}

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ theme?: string; mode?: string; template?: string }> }) {
  const { theme, mode, template } = await searchParams;
  const selectedTheme = selectedCardTheme(theme);
  const selectedMode = selectedDisplayMode(mode);
  const selectedTemplate = selectedTheme ? selectedTemplateSlug(template) : undefined;
  const loginHref = `/login?${creationIntent('1', selectedTheme, selectedMode, selectedTemplate)?.authQuery ?? 'create=1'}`;
  const headers = await sessionHeaders();
  if (!headers) redirect(loginHref);
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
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
    <div className="creation-page" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
      <header className="creation-header container">
        <Link href="/" aria-label={t("هم‌هدیه، صفحهٔ اصلی", "Hamhediyeh home")}><Brand /></Link>
        <Link href="/dashboard">{t("بازگشت به داشبورد", "Back to dashboard")}</Link>
      </header>
      <main className="container">
        <h1>{t("ساخت کارت گروهی", "Create a group card")}</h1>
        {typeof accountId === 'string' ? (
          <InterfaceLanguageProvider locale={locale}><CreationWizard key={`${accountId}:${selectedTheme ?? ''}:${selectedMode ?? ''}:${selectedTemplate ?? ''}`} accountId={accountId}
            initialTheme={selectedTheme} initialMode={selectedMode} initialTemplate={selectedTemplate}
            quotes={quotes.flatMap(quote => quote ? [quote] : [])} /></InterfaceLanguageProvider>
        ) : <p role="status">{t("فعلاً نمی‌توانیم حساب شما را بررسی کنیم. صفحه را دوباره باز کنید.", "We could not verify your account. Reload the page to try again.")}</p>}
      </main>
    </div>
  );
}
