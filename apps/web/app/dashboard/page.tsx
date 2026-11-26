import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Brand, occasionLabels } from '../components';
import { giftApi, type Celebration } from '../data';
import { createCelebration, editDraft, logout } from './actions';
import { PublishForm } from './publish-form';
import { CardPicker } from './card-picker';
import { InviteLink } from './invite-link';
import { SaveButton } from './save-button';
import './dashboard.css';

type OwnedCelebration = Celebration & { status: string; visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
  contributions?: { id: string; anonymous: boolean; guestName: string | null; message: { body: string } }[] };
const statuses: Record<string, string> = { DRAFT: 'پیش‌نویس', ACTIVE: 'فعال', CLOSED: 'بسته' };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const token = (await cookies()).get('gift_session')?.value;
  if (!token) redirect('/login');
  const headers = { cookie: `gift_session=${encodeURIComponent(token)}` };
  const [response, adminAccess] = await Promise.all([
    giftApi('owner/celebrations', { headers }).catch(() => null),
    giftApi('admin/access', { headers }).catch(() => null),
  ]);
  if (response?.status === 401) redirect('/login');
  const payload: unknown = response?.ok ? await response.json().catch(() => null) : null;
  const celebrations = Array.isArray(payload) ? payload as OwnedCelebration[] : null;
  const { result } = await searchParams;

  return (
    <div className="dashboard container">
      <header className="dashboard-header">
        <Link href="/"><Brand /></Link>
        <Link className="text-link" href="/">صفحهٔ اصلی</Link>
        {adminAccess?.ok && <Link className="text-link" href="/admin">مدیریت سایت</Link>}
        <Link className="text-link" href="/account">حساب کاربری</Link>
        <form action={logout}><button className="button button-small" type="submit">خروج</button></form>
      </header>
      <main>
        <h1>جشن‌های من</h1>
        {result === 'edit' && <p className="form-message" role="status">تغییرات پیش‌نویس ذخیره شد.</p>}
        {result === 'publish' && <p className="form-message" role="status">جشن با سطح دسترسی انتخاب‌شده فعال شد.</p>}
        {result === 'update-error' && <p className="form-error" role="alert">انجام تغییر تأیید نشد. وضعیت جشن را بررسی کنید.</p>}
        {result === 'logout-error' && <p className="form-error" role="alert">خروج انجام نشد. دوباره تلاش کنید.</p>}
        {result === 'created' && <p className="form-message" role="status">پیش‌نویس جشن ذخیره شد.</p>}
        {result === 'invalid' && <p className="form-error" role="alert">عنوان و مناسبت را بررسی کنید و دوباره تلاش کنید.</p>}
        {result === 'unavailable' && <p className="form-error" role="alert">نتوانستیم ثبت جشن را تأیید کنیم. پیش از تلاش دوباره، فهرست جشن‌ها را بررسی کنید.</p>}
        <div className="dashboard-grid">
          <section aria-labelledby="my-celebrations">
            <h2 id="my-celebrations">فهرست جشن‌ها</h2>
            {celebrations === null ? <p role="status">فعلاً فهرست جشن‌ها در دسترس نیست. صفحه را دوباره بارگذاری کنید.</p> :
              celebrations.length === 0 ? <p>هنوز جشنی نساخته‌اید. با فرم همین صفحه اولین پیش‌نویس را ذخیره کنید.</p> :
              <ul className="dashboard-list">{celebrations.map((item) => (
                <li key={item.slug}>
                  <span className="eyebrow">{statuses[item.status]} · {occasionLabels[item.occasion ?? 'OTHER']}</span>
                  <h3>{item.title}</h3>
                  {item.beneficiary && <p>برای {item.beneficiary.displayName}</p>}
                  {item.description && <p>{item.description}</p>}
                  {!!item.contributions?.length && <details>
                    <summary>آخرین پیام‌های تبریک</summary>
                    {item.contributions.map(note => <blockquote key={note.id}>
                      <strong>{note.anonymous ? 'ناشناس' : note.guestName || 'مهمان'}</strong>
                      <p>{note.message.body}</p>
                    </blockquote>)}
                  </details>}
                  {(item.status === 'DRAFT' || item.visibility === 'PRIVATE') &&
                    <Link className="text-link" href={`/dashboard/preview/${encodeURIComponent(item.slug)}`}>
                      {item.status === 'DRAFT' ? 'پیش‌نمایش' : 'مشاهدهٔ جشن خصوصی'}
                    </Link>}
                  {item.status === 'ACTIVE' && (item.visibility === 'PRIVATE'
                    ? <p>دسترسی خصوصی</p>
                    : <>
                      <Link className="text-link" href={`/celebrations/${encodeURIComponent(item.slug)}`}>باز کردن صفحهٔ جشن</Link>
                      <InviteLink slug={item.slug} />
                    </>)}
                  {item.status === 'DRAFT' && <details>
                    <summary>ویرایش و انتشار</summary>
                    <form className="dashboard-form" action={editDraft.bind(null, item.slug)}>
                      <label>عنوان جشن<input name="title" required maxLength={120} defaultValue={item.title} /></label>
                      <label>مناسبت<select name="occasion" defaultValue={item.occasion ?? 'OTHER'}>
                        {Object.entries(occasionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select></label>
                      <label>توضیحات<textarea name="description" rows={3} maxLength={2000} defaultValue={item.description ?? ''} /></label>
                      <CardPicker selected={item.cardTheme} beneficiary={item.beneficiary?.displayName} />
                      <SaveButton />
                    </form>
                    <PublishForm slug={item.slug} />
                  </details>}
                </li>
              ))}</ul>}
          </section>
          <section aria-labelledby="new-celebration">
            <h2 id="new-celebration">ساخت جشن</h2>
            <p>جشن به‌صورت پیش‌نویس خصوصی ذخیره می‌شود.</p>
            <form action={createCelebration} className="dashboard-form">
              <label>عنوان جشن<input name="title" required maxLength={120} /></label>
              <label>مناسبت
                <select name="occasion" required defaultValue="">
                  <option value="" disabled>انتخاب مناسبت</option>
                  {Object.entries(occasionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>نام دریافت‌کننده (اختیاری)<input name="beneficiaryName" maxLength={100} /></label>
              <CardPicker />
              <label>توضیحات (اختیاری)<textarea name="description" rows={4} maxLength={2000} /></label>
              <SaveButton />
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
