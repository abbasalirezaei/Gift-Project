import { translator } from '../../account/language';
import { browserLanguage } from '../../interface-language';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi, type Celebration } from '../../data';
import { MessageForm } from '../../celebrations/message-form';
import { hasActiveSession } from '../../session';

export async function ContributorPage({ slug, signature = false }: { slug: string; signature?: boolean }) {
  const locale = await browserLanguage();
  const t = translator(locale);
  const encoded = encodeURIComponent(slug);
  const response = await giftApi(`celebrations/by-slug/${encoded}`).catch(() => null);
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main className="celebration-page" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}><p role="status"> {t("دسترسی به جشن موقتاً برقرار نیست.", "The celebration is temporarily unavailable.")} </p></main>;
  const celebration = await response.json() as Celebration & {
    acceptsMessages: boolean; memberMessages: boolean; requiresGuestEmail: boolean;
    allowsAnonymous: boolean; allowsPrivate: boolean;
  };
  if (signature && celebration.displayMode === 'BOARD') notFound();
  const active = await hasActiveSession();
  const canSend = celebration.acceptsMessages || (celebration.memberMessages && active);
  return <main className="celebration-page" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <nav className="celebration-nav" aria-label={t("ناوبری جشن", "Celebration navigation")}><Link href={`/c/${encoded}`}> {t("بازگشت به جشن", "Back to celebration")} </Link></nav>
    <h1>{celebration.title}</h1>
    {canSend ? <MessageForm locale={locale} slug={slug} signature={signature} requireEmail={celebration.requiresGuestEmail} canAttach={active}
      allowsAnonymous={celebration.allowsAnonymous} allowsPrivate={celebration.allowsPrivate} />
      : celebration.memberMessages ? <Link href="/login"> {t("برای مشارکت وارد حساب شوید", "Sign in to participate")} </Link>
      : <p role="status"> {t("ثبت پیام و امضا برای این جشن بسته است.", "Messages and signatures are closed for this celebration.")} </p>}
  </main>;
}
