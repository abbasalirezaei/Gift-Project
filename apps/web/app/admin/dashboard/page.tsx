import { notFound, redirect } from 'next/navigation';
import { translator } from '../../account/language';
import { interfaceLanguage } from '../../interface-language';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { AdminShell } from '../admin-shell';

type StatCard = { title: string; value: string | number; subtitle: string };

async function adminRead<T>(path: string, headers: HeadersInit): Promise<T | null> {
  const response = await giftApi(path, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ? await response.json() as T : null;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('fa-IR').format(value);
}

function StatCard({ title, value, subtitle }: StatCard) {
  return (
    <div className="admin-stat-card">
      <div className="admin-stat-value">{value}</div>
      <div className="admin-stat-title">{title}</div>
      <div className="admin-stat-subtitle">{subtitle}</div>
    </div>
  );
}

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const range = query.range === 'day' || query.range === 'week' || query.range === 'month' ? query.range : 'month';

  const data = await adminRead<{
    range: string; period: { start: string; end: string };
    users: { total: number; new: number; blocked: number };
    celebrations: { total: number; new: number; suspended: number };
    finances: { contributions: number; payments: number; paymentAmount: string; refunds: number; pendingRefunds: number };
    content: { reports: number; pendingReports: number; notifications: number; media: number };
  }>(`admin/stats?range=${range}`, headers);

  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  const periodLabel = range === 'day' ? t('۲۴ ساعت گذشته', 'Last 24 hours') : range === 'week' ? t('۷ روز گذشته', 'Last 7 days') : t('۳۰ روز گذشته', 'Last 30 days');

  return (
    <AdminShell locale={locale} current="dashboard" title={t('داشبورد مدیریت', 'Admin dashboard')}>
      <section className="admin-section">
        <h2>{t('آمار کلی سایت', 'Site overview')}</h2>
        <p>{t('بازه زمانی', 'Period')}: {periodLabel} · {date.format(new Date(data?.period.start ?? new Date()))} تا {date.format(new Date(data?.period.end ?? new Date()))}</p>
        <div className="admin-stats-grid">
          <StatCard title={t('کاربران', 'Users')} value={data?.users.total ?? 0} subtitle={t('جدید در این بازه', 'New in period') + ': ' + formatNumber(data?.users.new ?? 0)} />
          <StatCard title={t('مسدود شده', 'Blocked')} value={data?.users.blocked ?? 0} subtitle={t('حساب مسدود', 'Blocked accounts')} />
          <StatCard title={t('جشن‌ها', 'Celebrations')} value={data?.celebrations.total ?? 0} subtitle={t('جدید در این بازه', 'New in period') + ': ' + formatNumber(data?.celebrations.new ?? 0)} />
          <StatCard title={t('تعلیق‌شده', 'Suspended')} value={data?.celebrations.suspended ?? 0} subtitle={t('جشن‌های تعلیق‌شده', 'Suspended celebrations')} />
          <StatCard title={t('مشارکتهای مالی', 'Contributions')} value={data?.finances.contributions ?? 0} subtitle={t('تراکنش‌ها', 'Payments') + ': ' + formatNumber(data?.finances.payments ?? 0)} />
          <StatCard title={t('مبلغ پرداخت شده', 'Paid amount')} value={data?.finances.paymentAmount ?? '0'} subtitle={t('تومان', 'Toman')} />
          <StatCard title={t('گزارش‌ها', 'Reports')} value={data?.content.reports ?? 0} subtitle={t('در انتظار بررسی', 'Pending') + ': ' + formatNumber(data?.content.pendingReports ?? 0)} />
          <StatCard title={t('بازپرداخت‌ها', 'Refunds')} value={data?.finances.refunds ?? 0} subtitle={t('در انتظار', 'Pending') + ': ' + formatNumber(data?.finances.pendingRefunds ?? 0)} />
          <StatCard title={t('اعلانات', 'Notifications')} value={data?.content.notifications ?? 0} subtitle={t('اعلان‌های سیستمی', 'System notifications')} />
          <StatCard title={t('مدیا', 'Media assets')} value={data?.content.media ?? 0} subtitle={t('فایل‌های ذخیره‌شده', 'Stored files')} />
        </div>
      </section>
      <nav className="admin-range-nav">
        {['day', 'week', 'month'].map((r) => (
          <a key={r} href={`/admin?tab=dashboard&range=${r}`} className={range === r ? 'admin-range-active' : ''}>
            {r === 'day' ? t('۲۴ ساعت', '24h') : r === 'week' ? t('هفته', 'Week') : t('ماه', 'Month')}
          </a>
        ))}
      </nav>
    </AdminShell>
  );
}
