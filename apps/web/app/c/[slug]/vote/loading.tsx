import styles from '../gift/participant.module.css';

export default function LoadingVote() {
  return <main className={styles.main}>
    <header className={styles.header}><h1>رأی‌گیری هدیه</h1></header>
    <p className={styles.empty} role="status">در حال بارگیری رأی‌گیری…</p>
  </main>;
}
