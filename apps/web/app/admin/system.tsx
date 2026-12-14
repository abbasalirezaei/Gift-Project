import Link from 'next/link';
import { AuditDateRange } from './audit-date-range';
import { dayBoundary, tehranDate } from '../dashboard/calendar/month';
import { notFound, redirect } from 'next/navigation';
import { translator } from '../account/language';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { AdminDataTable, AdminReviewLayout } from './data-table';
import { AdminIcon, AdminShell } from './admin-shell';

type AuditEntry = {
  id: string; createdAt: string; action: string; targetType: string; targetId: string; requestId: string | null;
  actor: { displayName: string }; metadata: unknown;
};

async function adminRead<T>(path: string, headers: HeadersInit): Promise<T | null> {
  const response = await giftApi(path, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ? await response.json() as T : null;
}

function recordedChange(metadata: unknown) {
  if (!metadata || typeof metadata !== 'object') return null;
  const fields = metadata as Record<string, unknown>;
  if (typeof fields.previous === 'string' && typeof fields.status === 'string') return [fields.previous, fields.status];
  if ([fields.previousPrice, fields.previousCurrency, fields.price, fields.currency].every(value => typeof value === 'string')) {
    return [fields.previousPrice + ' ' + fields.previousCurrency, fields.price + ' ' + fields.currency];
  }
  return null;
}

export async function AdminAudit({ locale, headers, page, action, actor, from, through, entry }: { locale: string; headers: HeadersInit; page: number; action?: string; actor?: string; from?: string; through?: string; entry?: string }) {
  const t = translator(locale);
  const selected = typeof action === 'string' && /^[A-Z_]{1,80}$/.test(action) ? action : '';
  const actorSearch = typeof actor === 'string' ? actor.trim().slice(0, 100) : '';
  const start = dayBoundary(from);
  const end = dayBoundary(through, true);
  const filters = new URLSearchParams({ ...(from && start ? { from } : {}), ...(through && end ? { through } : {}), ...(selected ? { action: selected } : {}), ...(actorSearch ? { actor: actorSearch } : {}) });
  const url = (index: number) => new URLSearchParams({ ...Object.fromEntries(filters), page: String(index) });
  const apiQuery = url(page);
  apiQuery.delete('from');
  apiQuery.delete('through');
  if (start) apiQuery.set('start', start);
  if (end) apiQuery.set('end', end);
  const invalidRange = Boolean(start && end && start >= end);
  const data = invalidRange ? null : await adminRead<{ items: AuditEntry[]; hasMore: boolean }>('admin/audit-logs?' + apiQuery, headers);
  const current = data?.items.find(item => item.id === entry) ?? data?.items[0];
  const change = recordedChange(current?.metadata);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
  return <AdminShell locale={locale} current="audit-logs" title={t('سوابق مدیریت', 'Audit logs')}>
    <section className="admin-section"><h2>{t('عملیات ثبت‌شده', 'Recorded actions')}</h2>
      <form className="admin-filters" action="/admin">
        <input type="hidden" name="tab" value="audit-logs" />
        <label>{t('کد عملیات', 'Action code')} <input name="action" dir="ltr" maxLength={80}
          pattern="[A-Z_]+" defaultValue={selected} /></label>
        <label>{t('نام مدیر', 'Administrator name')} <input name="actor" type="search" maxLength={100} defaultValue={actorSearch} /></label>
        <AuditDateRange key={JSON.stringify([from, through])} locale={locale} today={tehranDate(new Date())}
          from={start ? from : undefined} through={end ? through : undefined} />
        <button>{t('اعمال فیلتر', 'Apply filter')}</button>
      </form>
      {invalidRange ? <p role="alert">{t('تاریخ پایان باید برابر یا بعد از تاریخ شروع باشد.', 'End date must be on or after the start date.')}</p> : !data ? <p role="alert">{t('دریافت سوابق ممکن نیست.', 'Could not load the audit log.')}</p>
        : !data.items.length ? <p>{t('عملیاتی در این صفحه نیست.', 'There are no actions on this page.')}</p>
        : <AdminReviewLayout detailTitle={t('جزئیات رویداد', 'Event details')} queue={
            <AdminDataTable columns={[t('مدیر', 'Administrator'), t('عملیات', 'Action'), t('هدف', 'Target'), t('زمان', 'Time'), t('مشاهده', 'View')]}>
              {data.items.map(item => <tr key={item.id} data-selected={current?.id === item.id}>
                <th scope="row"><bdi>{item.actor.displayName}</bdi></th>
                <td><bdi>{item.action}</bdi></td>
                <td><bdi>{item.targetType}</bdi></td>
                <td><time dateTime={item.createdAt}>{dates.format(new Date(item.createdAt))}</time></td>
                <td><Link className="admin-row-link" aria-current={current?.id === item.id ? 'true' : undefined}
                  href={'/admin?' + new URLSearchParams({ ...Object.fromEntries(url(page)), tab: 'audit-logs', selected: item.id })}>
                  {t('جزئیات', 'Details')}
                </Link></td>
              </tr>)}
            </AdminDataTable>
          } detail={current && <>
            <dl className="admin-detail-fields">
              <div><dt>{t('شناسهٔ رویداد', 'Event ID')}</dt><dd><bdi>{current.id}</bdi></dd></div>
              <div><dt>{t('مدیر', 'Administrator')}</dt><dd><bdi>{current.actor.displayName}</bdi></dd></div>
              <div><dt>{t('عملیات', 'Action')}</dt><dd><bdi>{current.action}</bdi></dd></div>
              <div><dt>{t('هدف', 'Target')}</dt><dd><bdi>{current.targetType} · {current.targetId}</bdi></dd></div>
              <div><dt>{t('زمان', 'Time')}</dt><dd>{dates.format(new Date(current.createdAt))}</dd></div>
              {current.requestId && <div><dt>{t('شناسهٔ درخواست', 'Request ID')}</dt><dd><bdi>{current.requestId}</bdi></dd></div>}
            </dl>
            {change && <dl className="admin-detail-fields admin-change-fields">
              <div><dt>{t('مقدار قبل', 'Previous value')}</dt><dd><bdi>{change[0]}</bdi></dd></div>
              <div><dt>{t('مقدار بعد', 'New value')}</dt><dd><bdi>{change[1]}</bdi></dd></div>
            </dl>}
            {current.metadata != null && <>
              <h3>{t('داده‌های ثبت‌شده', 'Recorded data')}</h3>
              <pre className="admin-audit-data admin-content-preview" dir="ltr">{JSON.stringify(current.metadata, null, 2)}</pre>
            </>}
          </>} />}
      {(page > 1 || data?.hasMore) && <nav aria-label={t('صفحه‌بندی', 'Pagination')}>
        {page > 1 && <Link href={'/admin?tab=audit-logs&' + url(page - 1)}>{t('صفحهٔ قبل', 'Previous page')}</Link>}
        {data?.hasMore && <Link href={'/admin?tab=audit-logs&' + url(page + 1)}>{t('صفحهٔ بعد', 'Next page')}</Link>}
      </nav>}
    </section>
  </AdminShell>;
}

async function saveSettings(form: FormData) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi('admin/system-settings', {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
    body: JSON.stringify({ publicRegistration: form.get('publicRegistration') === 'on', confirmed: form.get('confirmed') === 'on' }),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  redirect('/admin?tab=system-settings&result=' + (response?.ok ? 'saved' : 'error'));
}

export async function AdminSystemSettings({ locale, headers, result }: { locale: string; headers: HeadersInit; result?: string }) {
  const t = translator(locale);
  const data = await adminRead<{ publicRegistration: boolean }>('admin/system-settings', headers);
  return <AdminShell locale={locale} current="system-settings" title={t('تنظیمات عمومی', 'General settings')}>
    {result === 'saved' && <p role="status">{t('تنظیمات ذخیره شد.', 'Settings saved.')}</p>}
    {result === 'error' && <p role="alert">{t('ذخیرهٔ تنظیمات انجام نشد.', 'Could not save settings.')}</p>}
    <nav className="admin-queue-tabs admin-settings-nav" aria-label={t('بخش‌های تنظیمات', 'Settings sections')}>
      <a href="#site-information">{t('اطلاعات سایت', 'Site information')}</a>
      <a href="#regional-settings">{t('تنظیمات منطقه‌ای', 'Regional settings')}</a>
      <a href="#public-registration">{t('ثبت‌نام عمومی', 'Public registration')}</a>
    </nav>
    <section className="admin-section" id="site-information">
      <h2>{t('اطلاعات سایت', 'Site information')}</h2>
      <div className="admin-site-identity">
        <label>{t('نام سایت', 'Site name')} <input readOnly value={t('هم‌هدیه', 'Hamhediyeh')} /></label>
        <div className="admin-settings-brand"><AdminIcon kind="gifts" />{t('هم‌هدیه', 'Hamhediyeh')}</div>
      </div>
      <p className="admin-muted">{t('ویرایش نام و لوگو در پنل در دسترس نیست.', 'The site name and logo cannot be edited in the panel.')}</p>
    </section>
    <section className="admin-section" id="regional-settings">
      <h2>{t('تنظیمات منطقه‌ای', 'Regional settings')}</h2>
      <div className="admin-regional-fields">
        <label>{t('زبان نمایش فعلی', 'Current display language')} <input readOnly value={locale === 'en-US' ? 'English' : 'فارسی'} /></label>
        <label>{t('منطقهٔ زمانی نمایش تاریخ', 'Display time zone')} <input dir="ltr" readOnly value="Asia/Tehran" /></label>
      </div>
    </section>
    <section className="admin-section" id="public-registration"><h2>{t('ثبت‌نام عمومی', 'Public registration')}</h2>
      {!data ? <p role="alert">{t('دریافت تنظیمات ممکن نیست.', 'Could not load settings.')}</p>
        : <form action={saveSettings}>
          <label><input name="publicRegistration" type="checkbox" defaultChecked={data.publicRegistration} />
            {t('درخواست کد ثبت‌نام برای کاربران تازه فعال باشد', 'Allow new users to request a registration code')}</label>
          <label><input name="confirmed" type="checkbox" required />
            {t('ذخیرهٔ تغییر را تأیید می‌کنم', 'I confirm the change')}</label>
          <button className="primary">{t('ذخیرهٔ تنظیمات', 'Save settings')}</button>
        </form>}
    </section>
  </AdminShell>;
}

export async function AdminPermissions({ locale, headers }: { locale: string; headers: HeadersInit }) {
  const t = translator(locale);
  const access = await adminRead<{ allowed: boolean }>('admin/access', headers);
  if (!access?.allowed && access !== null) notFound();
  return <AdminShell locale={locale} current="permissions" title={t('نقش‌ها و دسترسی‌ها', 'Roles and permissions')}>
    {access ? <><div className="admin-role-list">
      {[[t('مدیر سایت','Site administrator'),'permissions'],[t('مدیر مالی','Finance manager'),'transactions'],[t('ناظر محتوا','Content moderator'),'catalog'],[t('پشتیبانی','Support'),'users']].map(([label, icon], i) => <div key={icon} data-supported={i === 0}><AdminIcon kind={icon}/><div><strong>{label}</strong><small>{i === 0 ? t('نقش فعال','Enabled role') : t('تعریف نشده','Unavailable')}</small></div></div>)}
    </div><section className="admin-section">
      <h2>{t('دسترسی مدیر سایت', 'Site administrator access')}</h2>
      <p>{t('دسترسی پنل بر اساس فهرست مدیران در تنظیمات سرور تعیین می‌شود.', 'The server configuration determines who can access the admin panel.')}</p>
      <AdminDataTable columns={[t('بخش', 'Section'), t('مشاهده', 'View'), t('ایجاد', 'Create'), t('ویرایش', 'Edit'), t('حذف', 'Delete')]}>
        {[
          [t('کاربران', 'Users'), true, false, true, false],
          [t('جشن‌ها', 'Celebrations'), true, false, true, false],
          [t('گزارش‌های محتوا', 'Content reports'), true, false, true, false],
          [t('قالب‌ها', 'Templates'), true, true, true, false],
          [t('تراکنش‌ها', 'Transactions'), true, false, false, false],
          [t('تاریخچهٔ مدیریت', 'Audit logs'), true, false, false, false],
        ].map(([label, ...actions]) => <tr key={String(label)}>
          <th scope="row">{label}</th>
          {actions.map((allowed, index) => <td key={index}>{allowed
            ? <span className="admin-capability" aria-label={t('در دسترس', 'Available')}>✓</span>
            : <span aria-label={t('تعریف نشده', 'Unavailable')}>—</span>}</td>)}
        </tr>)}
      </AdminDataTable>
      <p className="admin-muted">{t('این جدول عملیات موجود برای مدیر سایت را نشان می‌دهد. ویرایش نقش‌ها از پنل در دسترس نیست.', 'This table reflects the operations available to site administrators. Roles cannot be edited in the panel.')}</p>
    </section></> : <p role="alert">{t('دریافت وضعیت دسترسی ممکن نیست.', 'Could not load access status.')}</p>}
  </AdminShell>;
}
