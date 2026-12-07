import { publishDraft } from './actions';
import { SaveButton } from './save-button';

export function PublishForm({ slug, visibility = 'PRIVATE', publishDesign }: {
  slug: string;
  visibility?: 'PRIVATE' | 'UNLISTED' | 'PUBLIC';
  publishDesign?: (form: FormData) => Promise<void>;
}) {
  return (
    <form className="dashboard-form dashboard-publish" action={publishDesign ?? publishDraft.bind(null, slug)}>
      <label>سطح دسترسی
        <select name="visibility" defaultValue={visibility}>
          <option value="PRIVATE">خصوصی، فقط در داشبورد</option>
          <option value="UNLISTED">فقط با پیوند جشن</option>
          <option value="PUBLIC">عمومی، قابل نمایش در صفحهٔ اصلی</option>
        </select>
      </label>
      <SaveButton label="انتشار جشن" />
    </form>
  );
}
