import Link from 'next/link';
import type { ReactNode } from 'react';
import { translator } from '../account/language';
import './style.css';

export function adminSections(locale: string) {
  const t = translator(locale);
  return {
    dashboard: t('داشبورد', 'Dashboard'),
    users: t('کاربران', 'Users'), reports: t('گزارش‌های محتوا', 'Content reports'),
    templates: t('قالب‌ها', 'Templates'), celebrations: t('جشن‌ها', 'Celebrations'),
    transactions: t('تراکنش‌ها', 'Transactions'), plans: t('تعرفه‌ها', 'Pricing'),
    catalog: t('دارایی‌ها و مناسبت‌ها', 'Assets and occasions'),
    media: t('مدیا و فایل‌ها', 'Media and files'),
    gifts: t('هدیه‌ها و پیشنهادها', 'Gifts and suggestions'),
    wallets: t('کیف پول‌ها', 'Wallets'),
    notifications: t('اعلانات', 'Notifications'),
    invitations: t('دعوت‌نامه‌ها', 'Invitations'),
    'audit-logs': t('سوابق مدیریت', 'Audit logs'),
    'system-settings': t('تنظیمات سیستم', 'System settings'),
  };
}

export function AdminShell({ locale, current, title, children }: {
  locale: string; current: keyof ReturnType<typeof adminSections> | 'refunds'; title: string; children: ReactNode;
}) {
  const t = translator(locale);
  const links = { ...adminSections(locale), refunds: t('بازپرداخت‌ها', 'Refunds') };
  return <main className="admin-page" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
    <header className="admin-heading">
      <Link href="/dashboard">{t('بازگشت به داشبورد من', 'Back to my dashboard')}</Link>
      <h1>{title}</h1>
    </header>
    <nav className="admin-tabs" aria-label={t('بخش‌های مدیریت', 'Administration sections')}>
      {Object.entries(links).map(([key, label]) => <Link key={key} aria-current={current === key ? 'page' : undefined}
        href={key === 'refunds' ? '/admin/refunds' : key === 'users' ? '/admin' : `/admin?tab=${key}`}>{label}</Link>)}
    </nav>
    {children}
  </main>;
}
