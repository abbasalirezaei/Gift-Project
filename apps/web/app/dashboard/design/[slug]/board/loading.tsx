import { browserLanguage } from '../../../../interface-language';
import { translator } from '../../../../account/language';
import styles from './board-editor.module.css';

export default async function LoadingBoardEditor() {
  const locale = await browserLanguage();
  const t = translator(locale);
  return <main className={styles.page} lang={locale} dir={locale === "en-US" ? "ltr" : "rtl"}>
    <h1> {t("ویرایشگر برد", "Board editor")} </h1>
    <p role="status"> {t("در حال بارگیری برد…", "Loading board…")} </p>
  </main>;
}
