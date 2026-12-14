import Link from 'next/link';
import type { ReactNode } from 'react';
import { translator } from '../account/language';
import './style.css';

export function adminSections(locale: string) {
  const t = translator(locale);
  return {
    permissions: t('نقش‌ها و دسترسی‌ها', 'Roles and permissions'),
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
    'audit-logs': t('تاریخچهٔ فعالیت مدیران', 'Audit logs'),
    'system-settings': t('تنظیمات عمومی', 'General settings'),
  };
}

export function AdminShell({ locale, current, title, subtitle, tools, children }: {
  locale: string; current: keyof ReturnType<typeof adminSections> | 'refunds'; title: string; subtitle?: ReactNode; tools?: ReactNode; children: ReactNode;
}) {
  const t = translator(locale);
  const links = { ...adminSections(locale), refunds: t('بازپرداخت‌ها', 'Refunds') };
  const groups = [
    { label: t('نمای کلی', 'Overview'), keys: ['dashboard', 'users', 'celebrations', 'reports'] },
    { label: t('محتوا و ارتباطات', 'Content and communications'), keys: ['templates', 'catalog', 'media', 'gifts', 'notifications', 'invitations'] },
    { label: t('مالی', 'Finance'), keys: ['transactions', 'wallets', 'refunds', 'plans'] },
    { label: t('سیستم', 'System'), keys: ['audit-logs', 'system-settings', 'permissions'] },
  ] satisfies { label: string; keys: (keyof typeof links)[] }[];

  const navigation = <nav className="admin-tabs" aria-label={t('بخش‌های مدیریت', 'Administration sections')}>
        {groups.map(group => <section key={group.label}>
          <h2>{group.label}</h2>
          {group.keys.map(key => <Link key={key} aria-current={current === key ? 'page' : undefined}
            href={key === 'refunds' ? '/admin/refunds' : `/admin?tab=${key}`}><AdminIcon kind={key} />{links[key]}</Link>)}
        </section>)}
      </nav>;

  return <div data-admin-section={current} className="admin-page admin-workspace" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
    <aside className="admin-sidebar">
      <Link href="/" className="admin-brand"><AdminIcon kind="gifts" />{t("هم‌هدیه", "Hamhediyeh")}</Link>
      <button className="admin-mobile-nav" popoverTarget="admin-drawer">{t("منوی مدیریت", "Admin menu")}</button>
      <div className="admin-desktop-navigation">{navigation}</div>
      <div id="admin-drawer" popover="auto" className="admin-drawer">
        <button popoverTarget="admin-drawer" popoverTargetAction="hide">{t("بستن منو", "Close menu")}</button>
        {navigation}
      </div>
    </aside>
    <main className="admin-content">
      <header className="admin-topbar"><div><h1>{title}</h1>{subtitle && <p className="admin-period-label">{subtitle}</p>}</div><div className="admin-header-tools">{tools}<Link href="/dashboard">{t('بازگشت به داشبورد من', 'Back to my dashboard')}</Link></div></header>
      {children}
    </main>
  </div>;
}

const adminIconPaths: Record<string, string> = {
  check: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M7 12l3 3 7-7',
  file: 'M5 3h8l6 6v12H5z M13 3v6h6',
  clock: 'M6 3h12 M6 21h12 M7 4c0 4 2 6 5 8-3 2-5 4-5 8 M17 4c0 4-2 6-5 8 3 2 5 4 5 8',
  dashboard: 'M3 10 12 3l9 7v10H3z M9 20v-6h6v6',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8',
  celebrations: 'M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2 M3 10h18 M8 3v4 M16 3v4',
  reports: 'M4 20v-5m5 5V11m5 9V7m5 13V3',
  templates: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  catalog: 'm12 3 9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  media: 'M3 4h18v16H3z M3 16l5-5 5 5 3-3 5 4 M17 8h.01',
  gifts: 'M3 9h18v4H3z M5 13v8h14v-8 M12 9v12 M12 9c-9 0-6-10-2-5z M12 9c9 0 6-10 2-5z',
  notifications: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  invitations: 'M3 5h18v14H3z M3 6l9 7 9-7',
  transactions: 'M3 5h18v14H3z M3 10h18 M6 15h4',
  refunds: 'M3 12a9 9 0 1 1 3 7 M3 5v7h7',
  'audit-logs': 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2',
  permissions: 'M12 22c5-3 8-7 8-12V5l-8-3-8 3v5c0 5 3 9 8 12z M9 12l2 2 4-4',
};
export function AdminIcon({ kind }: { kind: string }) {
  return <svg className="admin-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={adminIconPaths[kind] ?? 'M4 7h16 M4 12h16 M4 17h16'} />
  </svg>;
}
