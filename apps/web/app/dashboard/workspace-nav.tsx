import Link from 'next/link';
import { translator } from '../account/language';
import { Brand } from '../components';
import { logout } from './actions';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { UnreadBadge } from './unread-badge';
import './workspace-nav.css';

export async function WorkspaceNav({ locale, current, admin = false, unread }: {
  locale: string;
  current?: 'dashboard' | 'calendar' | 'notifications' | 'account';
  admin?: boolean;
  unread?: number;
}) {
  const t = translator(locale);
  let count = unread ?? 0;
  if (unread === undefined) {
    const headers = await sessionHeaders();
    const response = headers && await giftApi('notifications/unread', { headers }).catch(() => null);
    if (response?.ok) count = (await response.json().catch(() => null))?.unread ?? 0;
  }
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
        {key === 'notifications' && <UnreadBadge key={count} initial={count} locale={locale} />}
      </Link>)}
      {admin && <Link href="/admin">{t('مدیریت سایت', 'Site administration')}</Link>}
    </nav>
    <form action={logout}><button className="button button-secondary" type="submit">{t('خروج', 'Sign out')}</button></form>
  </div>;
}
