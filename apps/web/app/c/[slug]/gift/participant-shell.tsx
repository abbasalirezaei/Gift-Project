import Link from 'next/link';
import type { ReactNode } from 'react';
import { giftQuery } from './participant-data';
import styles from './participant.module.css';

export function ParticipantShell({ base, mode, children }: { base: string; mode: 'suggest' | 'vote'; children: ReactNode }) {
  return <main className={styles.main}>
    <nav className={styles.navigation} aria-label="ناوبری هدیه">
      <Link href={base}>بازگشت به جشن</Link>
      {mode === 'suggest' ? <Link href={`${base}/vote`}>رأی‌گیری هدیه</Link>
        : <Link href={`${base}/gift/suggest`}>پیشنهاد هدیه</Link>}
    </nav>
    <header className={styles.header}>
      <h1>{mode === 'suggest' ? 'پیشنهاد هدیه' : 'رأی‌گیری هدیه'}</h1>
    </header>
    {children}
  </main>;
}

export function GiftPagination({ path, after, nextCursor }: { path: string; after?: string; nextCursor: string | null }) {
  if (!after && !nextCursor) return null;
  return <nav className={styles.navigation} aria-label="صفحه‌های پیشنهادها">
    {after && <Link href={path}>ابتدای پیشنهادها</Link>}
    {nextCursor && <Link href={`${path}${giftQuery(nextCursor)}`}>صفحهٔ بعد</Link>}
  </nav>;
}
