import { changeDisplayMode } from '../../actions';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';

export function ManagementControls({ slug, mode, owner, status, archived }: {
  slug: string; mode: 'CARD' | 'BOARD'; owner: boolean; status: string; archived: boolean;
}) {
  async function changeLifecycle(action: 'pause' | 'resume' | 'close' | 'archive' | 'expiration', form: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const encoded = encodeURIComponent(slug);
    const body = action === 'expiration' ? { days: form.has('clear') ? null : Number(form.get('days')) }
      : { confirmed: form.has('confirmed') };
    const response = await giftApi(`owner/celebrations/${encoded}/${action}`, {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body),
    }).catch(() => null);
    if (response?.status === 401) redirect('/login');
    revalidatePath('/dashboard');
    redirect(`/dashboard/manage/${encoded}${response?.ok ? '' : '?result=lifecycle-error'}#controls`);
  }
  const active = status === 'ACTIVE' || status === 'PAUSED';
  return <section className="manage-section">
    <h2>تنظیمات جشن</h2>
    {owner && active && <form action={changeLifecycle.bind(null, status === 'PAUSED' ? 'resume' : 'pause')}>
      <button type="submit">{status === 'PAUSED' ? 'ادامهٔ جشن' : 'توقف موقت جشن'}</button>
    </form>}
    {status !== 'CLOSED' && <form action={changeDisplayMode.bind(null, slug)}>
      <label>حالت نمایش <select name="displayMode" defaultValue={mode}>
        <option value="CARD">کارت</option><option value="BOARD">برد پیام‌ها</option>
      </select></label>
      <button type="submit">ذخیرهٔ حالت نمایش</button>
    </form>}
    {owner && active && <details>
      <summary>انقضای خودکار</summary>
      <form className="dashboard-form" action={changeLifecycle.bind(null, 'expiration')}>
        <label>بستن خودکار پس از چند روز؟<input name="days" type="number" min={1} max={365} required /></label>
        <button type="submit">تنظیم مهلت</button>
        <button type="submit" name="clear" formNoValidate>برداشتن مهلت</button>
      </form>
    </details>}
    {owner && status !== 'CLOSED' && <details>
      <summary>بستن جشن</summary>
      <p>صفحهٔ عمومی بسته و ارسال‌ها و یادآوری‌های زمان‌بندی‌شده لغو می‌شوند.</p>
      <form action={changeLifecycle.bind(null, 'close')}>
        <label><input name="confirmed" type="checkbox" required /> بستن جشن را تأیید می‌کنم</label>
        <button type="submit">بستن جشن</button>
      </form>
    </details>}
    {owner && !archived && <details>
      <summary>بایگانی جشن</summary>
      <form action={changeLifecycle.bind(null, 'archive')}>
        <label><input name="confirmed" type="checkbox" required /> بستن و بایگانی جشن را تأیید می‌کنم</label>
        <button type="submit">بایگانی جشن</button>
      </form>
    </details>}
  </section>;
}
