import { translator } from '../../../../account/language';
import { browserLanguage } from '../../../../interface-language';
import styles from '../participant.module.css';

export default async function LoadingSuggestions() {
  const locale = await browserLanguage();
  const t = translator(locale);
  return <main className={styles.main}>
    <header className={styles.header}><h1> {t("پیشنهاد هدیه", "Suggest a gift")} </h1></header>
    <p className={styles.empty} role="status"> {t("در حال بارگیری پیشنهادها…", "Loading suggestions…")} </p>
  </main>;
}
