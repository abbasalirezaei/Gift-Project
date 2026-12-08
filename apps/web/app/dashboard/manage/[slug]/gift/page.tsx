import { redirect } from 'next/navigation';
import { giftApi } from '../../../../data';
import { sessionHeaders } from '../../../../session';
import { SaveButton } from '../../../save-button';
import { GiftManagementPage, giftPanelPath, readPoll, type GiftPageProps } from '../gift-management';

export const metadata = { title: 'پیشنهادهای هدیه | هم‌هدیه', robots: { index: false } };

export default async function GiftManagement({ params, searchParams }: GiftPageProps) {
  const [{ slug }, { after, result }] = await Promise.all([params, searchParams]);
  const data = await readPoll(slug, after);

  async function remove(id: string) {
    'use server';
    const headers = await sessionHeaders();
    if (!headers) redirect('/login');
    const encoded = encodeURIComponent(slug);
    const permission = await giftApi(`owner/celebrations/${encoded}/gift/votes`, { headers }).catch(() => null);
    if (permission?.status === 401) redirect('/login');
    const response = permission?.ok ? await giftApi(`celebrations/${encoded}/gift/suggestions/${encodeURIComponent(id)}`, {
      method: 'DELETE', headers,
    }).catch(() => null) : null;
    if (response?.status === 401) redirect('/login');
    redirect(giftPanelPath(slug, 'gift', after, response?.ok ? 'removed' : 'error'));
  }

  return <GiftManagementPage slug={slug} section="gift" result={result} after={after} data={data}>
    {data && <section className="manage-section" aria-labelledby="gift-catalog">
      <h2 id="gift-catalog">فهرست پیشنهادها</h2>
      {!data.items.length ? <p>در این صفحه پیشنهادی برای نمایش نیست.</p> : <ul className="gift-management-list">
        {data.items.map(item => <li className="gift-management-row" key={item.id}>
          <div>
            <h3 dir="auto">{item.title}</h3>
            {item.description && <p className="gift-management-description" dir="auto">{item.description}</p>}
          </div>
          {item.id !== data.selectedGift?.id && <form action={remove.bind(null, item.id)}>
            <SaveButton label="حذف پیشنهاد" />
          </form>}
        </li>)}
      </ul>}
    </section>}
  </GiftManagementPage>;
}
