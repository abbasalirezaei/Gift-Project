import { changeDisplayMode } from '../../actions';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';

export function ManagementControls({ slug, mode, owner, status }: { slug: string; mode: 'CARD' | 'BOARD'; owner: boolean; status: string }) {
  async function changeLifecycle() {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const action = status === 'PAUSED' ? 'resume' : 'pause';
    const encoded = encodeURIComponent(slug);
    const response = await giftApi(`owner/celebrations/${encoded}/${action}`, { method: 'POST', headers }).catch(() => null);
    if (response?.status === 401) redirect('/login');
    revalidatePath('/dashboard');
    redirect(`/dashboard/manage/${encoded}${response?.ok ? '' : '?result=lifecycle-error'}#controls`);
  }
  return <section className="manage-section">
    <h2>تنظیمات جشن</h2>
    {owner && (status === 'ACTIVE' || status === 'PAUSED') && <form action={changeLifecycle}>
      <button type="submit">{status === 'PAUSED' ? 'ادامهٔ جشن' : 'توقف موقت جشن'}</button>
    </form>}
    <form action={changeDisplayMode.bind(null, slug)}>
      <label>حالت نمایش <select name="displayMode" defaultValue={mode}>
        <option value="CARD">کارت</option><option value="BOARD">برد پیام‌ها</option>
      </select></label>
      <button type="submit">ذخیرهٔ حالت نمایش</button>
    </form>
  </section>;
}
