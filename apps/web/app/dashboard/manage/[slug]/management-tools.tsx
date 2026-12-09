import Link from 'next/link';
import { translator } from '../../../account/language';

export function ManagementTools({ slug, locale, current, owner = false, closed = false }: {
  slug: string; locale: string; current?: string; owner?: boolean; closed?: boolean;
}) {
  const t = translator(locale);
  const base = `/dashboard/manage/${encodeURIComponent(slug)}`;
  const groups = [
    { label: t('مشارکت و محتوا', 'Participation and content'), links: [
      ['messages', t('مدیریت پیام‌ها', 'Manage messages')], ['participants', t('اعضای جشن', 'Celebration members')],
      ['contributions', t('مشارکت‌ها', 'Contributions')], ['media', t('رسانه‌ها', 'Media')],
    ] },
    { label: t('هدیه و مالی', 'Gifts and finance'), links: [
      ...(!closed ? [['gift', t('پیشنهادهای هدیه', 'Gift suggestions')], ['votes', t('رأی‌گیری', 'Voting')]] : []),
      ['finances', t('خلاصهٔ مالی', 'Financial summary')], ['finances/refunds', t('بازپرداخت‌ها', 'Refunds')],
    ] },
    { label: t('گزارش‌ها', 'Reports'), links: [
      ['activity', t('فعالیت اخیر', 'Recent activity')], ['analytics', t('آمار جشن', 'Celebration analytics')],
    ] },
    ...(owner ? [{ label: t('دسترسی و تنظیمات', 'Access and settings'), links: [
      ['invite', t('دعوت‌نامه‌ها', 'Invitations')], ['share', t('پیوندهای اشتراک', 'Share links')],
      ['settings', t('تنظیمات مشارکت', 'Participation settings')],
    ] }] : []),
  ];

  return <details className="manage-tools">
    <summary>{t('ابزارهای مدیریت جشن', 'Celebration tools')}</summary>
    <nav className="manage-tool-groups" aria-label={t('ابزارهای مدیریت جشن', 'Celebration tools')}>
      {groups.map(group => <div key={group.label}>
        <p>{group.label}</p>
        <ul>{group.links.map(([segment, label]) => <li key={segment}>
          <Link href={`${base}/${segment}`} aria-current={segment === current ? 'page' : undefined}>{label}</Link>
        </li>)}</ul>
      </div>)}
    </nav>
  </details>;
}
