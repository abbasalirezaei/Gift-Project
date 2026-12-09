import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '../components';
import { translator } from './language';
import './account.css';

type Area = 'profile' | 'settings' | 'media';

export function AccountShell({ locale, area, title, children }: {
  locale: string; area: Area; title: string; children: ReactNode;
}) {
  const t = translator(locale);
  const routes = [
    { key: 'profile', href: '/account', label: t('پروفایل', 'Profile') },
    { key: 'settings', href: '/settings', label: t('تنظیمات حساب', 'Account settings') },
    { key: 'media', href: '/me/media', label: t('رسانه‌های من', 'My media') },
  ];
  return <main className="account" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
    <header className="account-heading">
      <Link href="/" aria-label={t('صفحهٔ اصلی هم‌هدیه', 'Hamhediyeh home')}><Brand /></Link>
      <Link className="text-link" href="/dashboard">{t('بازگشت به داشبورد', 'Back to dashboard')}</Link>
      <h1>{title}</h1>
    </header>
    <nav className="account-navigation" aria-label={t('ناوبری حساب', 'Account navigation')}>
      <ul>{routes.map(route => <li key={route.key}>
        <Link href={route.href} aria-current={area === route.key ? 'page' : undefined}>{route.label}</Link>
      </li>)}</ul>
      {area === 'settings' && <ul className="account-jumps">
        <li><a href="#security">{t('امنیت', 'Security')}</a></li>
        <li><a href="#sessions">{t('نشست‌ها', 'Sessions')}</a></li>
        <li><a href="#notifications">{t('اعلان‌ها', 'Notifications')}</a></li>
        <li><a href="#privacy">{t('حریم خصوصی', 'Privacy')}</a></li>
        <li><a href="#history">{t('تاریخچهٔ پرداخت', 'Payment history')}</a></li>
        <li><a href="#close">{t('بستن حساب', 'Close account')}</a></li>
      </ul>}
    </nav>
    <div className="account-content">{children}</div>
  </main>;
}
