import { translator } from '../../../account/language';
import { browserLanguage } from '../../../interface-language';
import styles from '../gift/participant.module.css';

export default async function LoadingVote() {
  const locale = await browserLanguage();
  const t = translator(locale);
  return <main className={styles.main}>
    <header className={styles.header}><h1> {t("رأی‌گیری هدیه", "Gift voting")} </h1></header>
    <p className={styles.empty} role="status"> {t("در حال بارگیری رأی‌گیری…", "Loading voting…")} </p>
  </main>;
}
