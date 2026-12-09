import Link from 'next/link';
import type { ReactNode } from 'react';
import { translator } from '../../../account/language';

export function ManagementNotice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <p className={error ? 'manage-record-notice form-error' : 'manage-record-notice'} role={error ? 'alert' : undefined}>
    {children}
  </p>;
}

export function ManagementPagination({ locale, first, next }: { locale: string; first?: string; next?: string }) {
  if (!first && !next) return null;
  const t = translator(locale);
  return <nav className="manage-record-pagination" aria-label={t('صفحه‌بندی فهرست', 'List pagination')}>
    {first && <Link className="button button-secondary" href={first}>{t('ابتدای فهرست', 'First page')}</Link>}
    {next && <Link className="button button-secondary" href={next}>{t('صفحهٔ بعد', 'Next page')}</Link>}
  </nav>;
}
