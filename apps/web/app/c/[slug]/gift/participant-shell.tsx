import { InterfaceLanguageProvider } from '../../../interface-language-context';
import { translator } from '../../../account/language';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { giftQuery } from './participant-data';
import styles from './participant.module.css';

export function ParticipantShell({ base, mode, children, locale }: { locale: string; base: string; mode: 'suggest' | 'vote'; children: ReactNode }) {
  const t = translator(locale);
  return <InterfaceLanguageProvider locale={locale}><main className={styles.main}>
    <nav className={styles.navigation} aria-label={t("ناوبری هدیه", "Gift navigation")}>
      <Link href={base}> {t("بازگشت به جشن", "Back to celebration")} </Link>
      {mode === 'suggest' ? <Link href={`${base}/vote`}> {t("رأی‌گیری هدیه", "Gift voting")} </Link>
        : <Link href={`${base}/gift/suggest`}> {t("پیشنهاد هدیه", "Suggest a gift")} </Link>}
    </nav>
    <header className={styles.header}>
      <h1>{mode === 'suggest' ? t("پیشنهاد هدیه", "Suggest a gift") : t("رأی‌گیری هدیه", "Gift voting")}</h1>
    </header>
    {children}
  </main></InterfaceLanguageProvider>;
}

export function GiftPagination({ path, after, nextCursor, locale }: { locale: string; path: string; after?: string; nextCursor: string | null }) {
  const t = translator(locale);
  if (!after && !nextCursor) return null;
  return <nav className={styles.navigation} aria-label={t("صفحه‌های پیشنهادها", "Suggestion pages")}>
    {after && <Link href={path}> {t("ابتدای پیشنهادها", "First page")} </Link>}
    {nextCursor && <Link href={`${path}${giftQuery(nextCursor)}`}> {t("صفحهٔ بعد", "Next page")} </Link>}
  </nav>;
}
