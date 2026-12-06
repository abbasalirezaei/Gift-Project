import { changeDisplayMode } from '../../actions';

export function ManagementControls({ slug, mode }: { slug: string; mode: 'CARD' | 'BOARD' }) {
  return <section className="manage-section">
    <h2>تنظیمات جشن</h2>
    <form action={changeDisplayMode.bind(null, slug)}>
      <label>حالت نمایش <select name="displayMode" defaultValue={mode}>
        <option value="CARD">کارت</option><option value="BOARD">برد پیام‌ها</option>
      </select></label>
      <button type="submit">ذخیرهٔ حالت نمایش</button>
    </form>
  </section>;
}
