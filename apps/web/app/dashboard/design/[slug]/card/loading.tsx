import { translator } from '../../../../account/language';
import { browserLanguage } from '../../../../interface-language';

export default async function LoadingCardEditor() {
  const locale = await browserLanguage();
  const t = translator(locale);
  return <main className="card-studio" lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <h1> {t("ویرایشگر کارت", "Card editor")} </h1>
    <p role="status"> {t("در حال بارگیری کارت…", "Loading card…")} </p>
  </main>;
}
