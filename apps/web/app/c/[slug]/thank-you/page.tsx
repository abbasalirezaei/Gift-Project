import { translator } from '../../../account/language';
import { browserLanguage } from '../../../interface-language';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';

export default async function ThankYouPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ kind?: string }>;
}) {
  const locale = await browserLanguage();
  const t = translator(locale);
  const { slug } = await params;
  const { kind } = await searchParams;
  const path = `/c/${encodeURIComponent(slug)}`;
  const headers = await sessionHeaders();
  const [response, note] = await Promise.all([
    giftApi(`celebrations/by-slug/${encodeURIComponent(slug)}`).catch(() => null),
    giftApi(`celebrations/${encodeURIComponent(slug)}/thanks`, { headers: headers ?? undefined }).catch(() => null),
  ]);
  const thanks: { text?: string | null } | null = note?.ok ? await note.json() : null;
  if (response?.status === 404 && !thanks?.text) notFound();
  return <main className="celebration-page" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <h1> {t("ممنون که همراه جشن بودید", "Thanks for celebrating with us")} </h1>
    <p>{kind === 'signature' ? t("امضای شما ثبت شد.", "Your signature was saved.") : kind === 'message' ? t("پیام تبریک شما ثبت شد.", "Your message was posted.") : t("از همراهی شما متشکریم.", "Thank you for taking part.")}</p>
    {thanks?.text && <section><h2> {t("پیام تشکر دریافت‌کننده", "A thank-you note from the recipient")} </h2><p dir="auto">{thanks.text}</p></section>}
    {response?.ok && <nav className="celebration-nav" aria-label={t("ناوبری جشن", "Celebration navigation")}>
      <Link href={path}> {t("بازگشت به جشن", "Back to celebration")} </Link>
      <Link href={`${path}/wall`}> {t("دیوار پیام‌ها", "Message wall")} </Link>
    </nav>}
  </main>;
}
