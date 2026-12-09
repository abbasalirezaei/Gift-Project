import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { translator } from '../account/language';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { AdminShell } from './admin-shell';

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

export async function AdminAudit({ locale, headers, page, action }: { locale: string; headers: HeadersInit; page: number; action?: string }) {
  const t = translator(locale);
  const selected = typeof action === 'string' && /^[A-Z_]{1,80}$/.test(action) ? action : '';
  const filters = new URLSearchParams(selected ? { action: selected } : {});
  const url = (index: number) => new URLSearchParams({ ...Object.fromEntries(filters), page: String(index) });
  const data = await adminRead<{ items: AuditEntry[]; hasMore: boolean }>('admin/audit-logs?' + url(page), headers);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' });
  return <AdminShell locale={locale} current="audit-logs" title={t('سوابق مدیریت', 'Audit logs')}>
    <section className="admin-section"><h2>{t('عملیات ثبت‌شده', 'Recorded actions')}</h2>
      <form className="admin-filters" action="/admin">
        <input type="hidden" name="tab" value="audit-logs" />
        <label>{t('کد عملیات', 'Action code')} <input name="action" dir="ltr" maxLength={80}
          pattern="[A-Z_]+" defaultValue={selected} /></label>
        <button>{t('اعمال فیلتر', 'Apply filter')}</button>
      </form>
      {!data ? <p role="alert">{t('دریافت سوابق ممکن نیست.', 'Could not load the audit log.')}</p>
        : !data.items.length ? <p>{t('عملیاتی در این صفحه نیست.', 'There are no actions on this page.')}</p>
        : <ul className="admin-list">{data.items.map(entry => <li key={entry.id}>
          <h3><bdi>{entry.action}</bdi></h3>
          <p><bdi>{entry.actor.displayName}</bdi> · <time dateTime={entry.createdAt}>{dates.format(new Date(entry.createdAt))}</time></p>
          <p className="admin-audit-data"><bdi>{entry.targetType}</bdi> · <bdi>{entry.targetId}</bdi></p>
          {entry.requestId && <p className="admin-audit-data">{t('شناسهٔ درخواست', 'Request ID')} <bdi>{entry.requestId}</bdi></p>}
          {entry.metadata != null && <details><summary>{t('جزئیات عملیات', 'Action details')}</summary>
            <code className="admin-audit-data" dir="ltr">{JSON.stringify(entry.metadata)}</code></details>}
        </li>)}</ul>}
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
  return <AdminShell locale={locale} current="system-settings" title={t('تنظیمات سیستم', 'System settings')}>
    {result === 'saved' && <p role="status">{t('تنظیمات ذخیره شد.', 'Settings saved.')}</p>}
    {result === 'error' && <p role="alert">{t('ذخیرهٔ تنظیمات انجام نشد.', 'Could not save settings.')}</p>}
    <section className="admin-section"><h2>{t('ثبت‌نام عمومی', 'Public registration')}</h2>
      {!data ? <p role="alert">{t('دریافت تنظیمات ممکن نیست.', 'Could not load settings.')}</p>
        : <form action={saveSettings}>
          <label><input name="publicRegistration" type="checkbox" defaultChecked={data.publicRegistration} />
            {t('درخواست کد ثبت‌نام برای کاربران تازه فعال باشد', 'Allow new users to request a registration code')}</label>
          <label><input name="confirmed" type="checkbox" required />
            {t('ذخیرهٔ تغییر را تأیید می‌کنم', 'I confirm the change')}</label>
          <button>{t('ذخیرهٔ تنظیمات', 'Save settings')}</button>
        </form>}
    </section>
  </AdminShell>;
}
