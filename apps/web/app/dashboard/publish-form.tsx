import { publishDraft } from './actions';
import { SaveButton } from './save-button';

export function PublishForm({ slug }: { slug: string }) {
  return (
    <form className="dashboard-form dashboard-publish" action={publishDraft.bind(null, slug)}>
      <label>سطح دسترسی
        <select name="visibility" defaultValue="PRIVATE">
          <option value="PRIVATE">خصوصی، فقط در داشبورد</option>
          <option value="UNLISTED">فقط با پیوند جشن</option>
          <option value="PUBLIC">عمومی، قابل نمایش در صفحهٔ اصلی</option>
        </select>
      </label>
      <SaveButton label="انتشار جشن" />
    </form>
  );
}
