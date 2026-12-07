import styles from './board-editor.module.css';

export default function LoadingBoardEditor() {
  return <main className={styles.page} dir="rtl">
    <h1>ویرایشگر برد</h1>
    <p role="status">در حال بارگیری برد…</p>
  </main>;
}
