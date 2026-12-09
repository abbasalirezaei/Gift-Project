import Link from 'next/link';
import { translator } from '../account/language';
import { Brand } from '../components';
import { logout } from './actions';
import './workspace-nav.css';

export function WorkspaceNav({ locale, current, admin = false, unread }: {
  locale: string;
  current?: 'dashboard' | 'calendar' | 'notifications' | 'account';
  admin?: boolean;
  unread?: number;
}) {
  const t = translator(locale);
  const links = [
    { key: 'dashboard', href: '/dashboard', label: t('جشن‌های من', 'My celebrations') },
    { key: 'calendar', href: '/dashboard/calendar', label: t('تقویم مناسبت‌ها', 'Occasion calendar') },
    { key: 'notifications', href: '/dashboard/notifications', label: t('اعلان‌ها', 'Notifications') },
    { key: 'account', href: '/settings', label: t('تنظیمات حساب', 'Account settings') },
  ];

  return <div className="workspace-nav">
    <Link href="/" className="workspace-brand" aria-label={t('صفحهٔ اصلی', 'Home')}><Brand /></Link>
    <nav aria-label={t('ناوبری حساب و جشن‌ها', 'Account and celebration navigation')}>
      {links.map(({ key, href, label }) => <Link key={key} href={href} aria-current={current === key ? 'page' : undefined}>
        {label}
        {key === 'notifications' && !!unread && <span className="workspace-unread"
          title={t('اعلان خوانده‌نشده', 'Unread notifications')}>{unread.toLocaleString(locale)}</span>}
      </Link>)}
      {admin && <Link href="/admin">{t('مدیریت سایت', 'Site administration')}</Link>}
    </nav>
    <form action={logout}><button className="button button-secondary" type="submit">{t('خروج', 'Sign out')}</button></form>
  </div>;
}
