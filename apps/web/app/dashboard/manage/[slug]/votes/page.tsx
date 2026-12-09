import { redirect } from 'next/navigation';
import { giftApi } from '../../../../data';
import { sessionHeaders } from '../../../../session';
import { SaveButton } from '../../../save-button';
import { count, GiftManagementPage, giftPanelPath, readPoll, type GiftPageProps } from '../gift-management';

export const metadata = { title: 'نتایج رأی‌گیری | هم‌هدیه', robots: { index: false } };

export default async function GiftVotesManagement({ params, searchParams }: GiftPageProps) {
  const [{ slug }, { after, result }] = await Promise.all([params, searchParams]);
  const data = await readPoll(slug, after);

  async function change(operation: { open: boolean } | { suggestionId: string }, form: FormData) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const selecting = 'suggestionId' in operation;
    if (selecting && !form.has('confirmed')) redirect(giftPanelPath(slug, 'votes', after, 'confirm'));
    const response = await giftApi(`owner/celebrations/${encodeURIComponent(slug)}/gift/votes/${selecting ? 'select' : 'state'}`, {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(operation),
    }).catch(() => null);
    if (response?.status === 401) redirect('/login');
    const status = selecting ? 'selected' : operation.open ? 'opened' : 'closed';
    redirect(giftPanelPath(slug, 'votes', after, response?.ok ? status : 'error'));
  }

  return <GiftManagementPage slug={slug} section="votes" result={result} after={after} data={data}>
    {data && <>
      <section className="manage-section gift-management-poll" aria-labelledby="poll-state">
        <div>
          <h2 id="poll-state" className="ds-badge" data-tone={data.open ? 'success' : 'warning'}>{data.open ? 'رأی‌گیری باز است.' : 'رأی‌گیری بسته است.'}</h2>
          <p>مجموع رأی‌های گزینه‌های موجود <strong>{count.format(data.voteCount)}</strong></p>
        </div>
        {!data.selectedGift && <form action={change.bind(null, { open: !data.open })}>
          <SaveButton label={data.open ? 'بستن رأی‌گیری' : 'باز کردن رأی‌گیری'} />
        </form>}
      </section>
      <section className="manage-section" aria-labelledby="poll-results">
        <h2 id="poll-results">رأی هر پیشنهاد</h2>
        {!data.items.length ? <p>در این صفحه پیشنهادی برای نمایش نیست.</p> : <ul className="gift-management-list">
          {data.items.map(item => <li className="gift-management-row" key={item.id}>
            <div>
              <h3 dir="auto">{item.title}</h3>
              <p className="gift-management-count">{count.format(item.votes)} رأی</p>
              {item.description && <p className="gift-management-description" dir="auto">{item.description}</p>}
            </div>
            {!data.open && !data.selectedGift && data.canChoose && <details>
              <summary>انتخاب هدیهٔ نهایی</summary>
              <form action={change.bind(null, { suggestionId: item.id })}>
                <label><input type="checkbox" name="confirmed" required /> انتخاب <bdi>{item.title}</bdi> را تأیید می‌کنم</label>
                <SaveButton label="تأیید انتخاب نهایی" />
              </form>
            </details>}
          </li>)}
        </ul>}
      </section>
    </>}
  </GiftManagementPage>;
}
