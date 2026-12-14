import { formatGiftAmount } from '../../create/quote';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { translator } from '../../account/language';
import { interfaceLanguage } from '../../interface-language';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { AdminIcon, AdminShell } from '../admin-shell';

type StatCard = { title: string; value: string | number; subtitle: string; icon: string };

async function adminRead<T>(path: string, headers: HeadersInit): Promise<T | null> {
  const response = await giftApi(path, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ? await response.json() as T : null;
}

function StatCard({ title, value, subtitle, icon }: StatCard) {
  return (
    <div className="admin-stat-card">
      <span className="admin-stat-icon"><AdminIcon kind={icon} /></span>
      <div>
      <div className="admin-stat-title">{title}</div>
      <div className="admin-stat-value">{value}</div>
      <div className="admin-stat-subtitle">{subtitle}</div>
      </div>
    </div>
  );
}

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const formatNumber = (value: number) => value.toLocaleString(locale);
  const query = await searchParams;
  const range = query.range === 'day' || query.range === 'week' || query.range === 'month' ? query.range : 'month';

  const data = await adminRead<{
    activity?: { from: string; users: number; celebrations: number }[];
    range: string; period: { start: string; end: string };
    users: { total: number; new: number; blocked: number };
    celebrations: { total: number; new: number; suspended: number };
    finances: { contributions: number; payments: number; paymentAmount: string; paidTotals?: { amount: string; currency: string }[]; refunds: number; pendingRefunds: number };
    content: { reports: number; pendingReports: number; notifications: number; media: number };
  }>(`admin/stats?range=${range}`, headers);

  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  const activity = data?.activity ?? [];
  const maxActivity = Math.max(1, ...activity.flatMap(point => [point.users, point.celebrations]));
  const chartStep = Math.ceil(maxActivity / 4);
  const chartDate = new Intl.DateTimeFormat(locale, range === 'day'
    ? { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Tehran' }
    : { month: 'short', day: 'numeric', timeZone: 'Asia/Tehran' });
  const periodLabel = range === 'day' ? t('۲۴ ساعت گذشته', 'Last 24 hours') : range === 'week' ? t('۷ روز گذشته', 'Last 7 days') : t('۳۰ روز گذشته', 'Last 30 days');

  return (
    <AdminShell locale={locale} current="dashboard" title={t('داشبورد مدیریت', 'Admin dashboard')} subtitle={data && date.format(new Date(data.period.start)) + ' ' + t('تا', 'to') + ' ' + date.format(new Date(data.period.end))}
      tools={<details className="admin-period-menu">
        <summary><AdminIcon kind="celebrations" />{periodLabel}<span aria-hidden="true">⌄</span></summary>
        <nav>{(['day', 'week', 'month'] as const).map((r, i) => <Link key={r} href={`/admin?tab=dashboard&range=${r}`} aria-current={range === r ? 'true' : undefined}>
          {[t('۲۴ ساعت گذشته', 'Last 24 hours'), t('۷ روز گذشته', 'Last 7 days'), t('۳۰ روز گذشته', 'Last 30 days')][i]}</Link>)}</nav>
      </details>}>
      <section className="admin-dashboard-overview">
        {!data ? <p role="status">{t('آمار فعلاً در دسترس نیست.', 'Statistics are temporarily unavailable.')}</p> : <>
        <div className="admin-stats-grid">
          <StatCard title={t('کاربران', 'Users')} icon="users" value={formatNumber(data.users.total)} subtitle={t('جدید در این بازه', 'New in period') + ': ' + formatNumber(data.users.new ?? 0)} />
          <StatCard title={t('جشن‌ها', 'Celebrations')} icon="celebrations" value={formatNumber(data.celebrations.total)} subtitle={t('جدید در این بازه', 'New in period') + ': ' + formatNumber(data.celebrations.new ?? 0)} />
          <StatCard title={t('مشارکت‌های مالی', 'Contributions')} icon="catalog" value={formatNumber(data.finances.contributions)} subtitle={t('تراکنش‌ها', 'Payments') + ': ' + formatNumber(data.finances.payments ?? 0)} />
          <StatCard title={t('مبلغ پرداخت شده', 'Paid amount')} icon="transactions" value={data.finances.paidTotals?.map(row => formatGiftAmount(row.amount, row.currency, locale)).join(' · ') || '—'} subtitle={t('پرداخت‌های موفق به تفکیک ارز', 'Successful payments by currency')} />
        </div>
        </>}
      </section>
      {data && <div className="admin-dashboard-details">
        <section className="admin-section">
          <h2>{t('روند فعالیت', 'Activity trend')}</h2>
          {activity.length > 1 && <div className="admin-activity-chart">
            <div className="admin-chart-legend"><span>{t('کاربران جدید', 'New users')}</span><span>{t('جشن‌های جدید', 'New celebrations')}</span></div>
            <svg className="admin-series-chart" viewBox="0 0 640 198" preserveAspectRatio="none" aria-hidden="true">
              <defs>{['users','celebrations'].map((key,i) => <linearGradient key={key} id={'area-'+key} x2="0" y2="1">
                <stop offset="0%" stopColor={i ? '#9770ef' : '#12ba70'} stopOpacity=".24" />
                <stop offset="100%" stopColor={i ? '#9770ef' : '#12ba70'} stopOpacity=".025" />
              </linearGradient>)}</defs>
              {[0, 1, 2, 3, 4].map(tick => <g key={tick}><line x1="25" x2="632" y1={176 - tick * 40} y2={176 - tick * 40} />
                <text x="12" y={180 - tick * 40} textAnchor="middle">{(tick * chartStep).toLocaleString(locale)}</text></g>)}
              {(['users', 'celebrations'] as const).map(metric => {
                const points = activity.map((item, i) => ({ x: 25 + i * 607 / (activity.length - 1), y: 176 - 40 * item[metric] / chartStep }));
                const path = points.reduce((line, point, i) => {
                  if (!i) return 'M ' + point.x + ' ' + point.y;
                  const previous = points[i - 1];
                  const mid = (previous.x + point.x) / 2;
                  return line + ' C ' + mid + ' ' + previous.y + ', ' + mid + ' ' + point.y + ', ' + point.x + ' ' + point.y;
                }, '');
                return <g key={metric} data-series={metric}>
                  <path fill={'url(#area-' + metric + ')'} d={path + ' L 632 176 L 25 176 Z'} />
                  <path className="admin-series-line" d={path} />
                  {points.map((point, i) => <circle key={i} cx={point.x} cy={point.y} r="3" />)}
                </g>;
              })}
            </svg>
            <div className="admin-chart-dates" dir="ltr">{activity.map(point => <time key={point.from} dateTime={point.from}>{chartDate.format(new Date(point.from))}</time>)}</div>
            <details><summary>{t('آمار هر بخش از بازه', 'View interval counts')}</summary>
              <ul>{activity.map(point => <li key={point.from}>{chartDate.format(new Date(point.from))} · {t('کاربران', 'Users')} {point.users.toLocaleString(locale)} · {t('جشن‌ها', 'Celebrations')} {point.celebrations.toLocaleString(locale)}</li>)}</ul>
            </details>
          </div>}
          {activity.length < 2 && <dl className="admin-metric-list">
            <div><dt>{t('کاربران جدید', 'New users')}</dt><dd>{data.users.new.toLocaleString(locale)}</dd></div>
            <div><dt>{t('جشن‌های جدید', 'New celebrations')}</dt><dd>{data.celebrations.new.toLocaleString(locale)}</dd></div>
          </dl>}
        </section>
        <section className="admin-section">
          <h2>{t('وضعیت مدیریت', 'Management status')}</h2>
          <dl className="admin-metric-list">
            <div><dt><AdminIcon kind="permissions" />{t('کاربران مسدود', 'Blocked users')}</dt><dd>{data.users.blocked.toLocaleString(locale)}</dd></div>
            <div><dt><AdminIcon kind="celebrations" />{t('جشن‌های تعلیق‌شده', 'Suspended celebrations')}</dt><dd>{data.celebrations.suspended.toLocaleString(locale)}</dd></div>
            <div><dt><AdminIcon kind="reports" />{t('گزارش‌های در انتظار', 'Pending reports')}</dt><dd>{data.content.pendingReports.toLocaleString(locale)}</dd></div>
            <div><dt><AdminIcon kind="refunds" />{t('بازپرداخت‌های در انتظار', 'Pending refunds')}</dt><dd>{data.finances.pendingRefunds.toLocaleString(locale)}</dd></div>
          </dl>
        </section>
      </div>}
      <section className="admin-section">
        <h2>{t('دسترسی سریع', 'Quick access')}</h2>
        <div className="admin-quick-links">
          <Link href="/admin?tab=transactions"><AdminIcon kind="transactions" />{t('تراکنش‌ها', 'Transactions')}</Link>
          <Link href="/admin?tab=notifications"><AdminIcon kind="notifications" />{t('اعلان‌ها', 'Notifications')}</Link>
          <Link href="/admin?tab=media"><AdminIcon kind="media" />{t('فایل‌های رسانه‌ای', 'Media files')}</Link>
          <Link href="/admin?tab=invitations"><AdminIcon kind="invitations" />{t('دعوت‌نامه‌ها', 'Invitations')}</Link>
        </div>
      </section>

    </AdminShell>
  );
}
