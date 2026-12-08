import styles from '../participant.module.css';

export default function LoadingSuggestions() {
  return <main className={styles.main}>
    <header className={styles.header}><h1>پیشنهاد هدیه</h1></header>
    <p className={styles.empty} role="status">در حال بارگیری پیشنهادها…</p>
  </main>;
}
