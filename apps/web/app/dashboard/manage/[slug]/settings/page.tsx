import { redirect } from 'next/navigation';
import { giftApi } from '../../../../data';
import { sessionHeaders } from '../../../../session';
import { ManagementPage, managementRead } from '../management-page';

const labels = {
  messageOnlyEnabled: 'پذیرش پیام و امضا',
  guestMessagesEnabled: 'اجازهٔ پیام به مهمان',
  requireName: 'الزام نام',
  requireEmail: 'الزام ایمیل',
  requireAccount: 'الزام ورود به حساب',
  anonymousEnabled: 'اجازهٔ پیام ناشناس',
  privateMessagesEnabled: 'اجازهٔ پیام خصوصی برای میزبان',
  showAmounts: 'نمایش مبلغ مشارکت‌ها',
  showTotal: 'نمایش جمع مبلغ',
};
type Settings = Record<keyof typeof labels, boolean>;

export default async function SettingsPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ result?: string }>;
}) {
  const { slug } = await params;
  const { result } = await searchParams;
  const encoded = encodeURIComponent(slug);
  const page = await managementRead<{ title: string; status: string; settings: Settings | null }>(slug, 'settings');
  async function save(form: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const body = Object.fromEntries(Object.keys(labels).map(key => [key, form.has(key)]));
    const response = await giftApi(`owner/celebrations/${encoded}/settings`, {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body),
    }).catch(() => null);
    redirect(`/dashboard/manage/${encoded}/settings?result=${response?.ok ? 'saved' : 'error'}`);
  }
  return <ManagementPage current="settings" slug={slug} title="تنظیمات مشارکت جشن">
    {result === 'saved' && <p role="status">تنظیمات ذخیره شد.</p>}
    {result === 'error' && <p role="alert">ذخیرهٔ تنظیمات انجام نشد.</p>}
    {!page ? <p role="alert">بارگیری تنظیمات انجام نشد.</p> : <>
      <p>{page.title}</p>
      {page.status === 'CLOSED' && <p>تنظیمات جشن بسته قابل ویرایش نیست.</p>}
      <form className="dashboard-form manage-settings-form" action={save}>
        <fieldset disabled={page.status === 'CLOSED'}>
          <legend>دسترسی و نمایش مشارکت‌ها</legend>
          {(Object.keys(labels) as (keyof Settings)[]).map(key => <label key={key}>
            <input type="checkbox" name={key} defaultChecked={page.settings?.[key] ?? false} /> {labels[key]}
          </label>)}
          <p>اگر نام الزامی باشد، ثبت ناشناس غیرفعال می‌شود.</p>
          <button className="button button-primary">ذخیرهٔ تنظیمات</button>
        </fieldset>
      </form>
    </>}
  </ManagementPage>;
}
