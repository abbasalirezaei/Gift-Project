import Link from 'next/link';
import { Brand } from '../../components';
import '../dashboard.css';
import styles from './calendar.module.css';

export default function LoadingCalendar() {
  return <main className={`dashboard container ${styles.page}`} dir="rtl">
    <header className="dashboard-header">
      <Brand />
      <Link className="text-link" href="/dashboard">بازگشت به داشبورد</Link>
    </header>
    <h1>تقویم مناسبت‌ها</h1>
    <section className={styles.agenda} aria-busy="true">
      <p role="status">در حال بارگیری تقویم…</p>
    </section>
  </main>;
}
