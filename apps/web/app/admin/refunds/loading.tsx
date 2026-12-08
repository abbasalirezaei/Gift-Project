import { browserLanguage } from '../../interface-language';
import { translator } from '../../account/language';
import '../style.css';

export default async function LoadingRefunds() {
  const locale = await browserLanguage();
  const t = translator(locale);
  return <main className="admin-page" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"} aria-busy="true">
    <h1> {t("رسیدگی به بازپرداخت‌ها", "Review refunds")} </h1>
    <p role="status"> {t("در حال بارگیری درخواست‌ها…", "Loading requests…")} </p>
  </main>;
}
