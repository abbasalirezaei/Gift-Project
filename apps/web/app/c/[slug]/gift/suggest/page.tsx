import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { removeSuggestion, saveSuggestion } from '../actions';
import { giftPaths, giftQuery, giftSession, readParticipantGift, type SuggestionPage } from '../participant-data';
import { GiftActionButton, SuggestionForm } from '../participant-forms';
import { GiftPagination, ParticipantShell } from '../participant-shell';
import styles from '../participant.module.css';

export const metadata = { title: 'پیشنهاد هدیه | هم‌هدیه', robots: { index: false } };

export default async function SuggestGiftPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ after?: string; result?: string }>;
}) {
  const [{ slug }, { after, result }] = await Promise.all([params, searchParams]);
  const { base, endpoint, path } = giftPaths(slug, 'gift/suggest');
  const headers = await giftSession(path);
  const suggestions = await readParticipantGift<SuggestionPage>(`${endpoint}/suggestions${giftQuery(after)}`, path, headers);
  const requestId = randomUUID();
  const status = result === 'created' ? 'پیشنهاد ثبت شد.' : result === 'updated' ? 'پیشنهاد به‌روز شد.' : result === 'removed' ? 'پیشنهاد حذف شد.' : '';
  return <ParticipantShell base={base} mode="suggest">
    {status && <p className={styles.status} role="status">{status}</p>}
    {suggestions ? <div className={styles.workspace}>
      <section className={styles.panel} aria-labelledby="gift-new-title">
        <h2 id="gift-new-title">پیشنهاد تازه</h2>
        <SuggestionForm key={requestId} action={saveSuggestion.bind(null, slug, after, null, requestId)} />
      </section>
      <section aria-labelledby="gift-suggestions-title">
        <h2 id="gift-suggestions-title">پیشنهادها</h2>
        {!suggestions.items.length && <p className={styles.empty}>{after ? 'این صفحه پیشنهادی ندارد.' : 'هنوز پیشنهادی ثبت نشده است.'}</p>}
        <ul className={styles.options}>
          {suggestions.items.map(item => <li key={item.id} className={styles.panel}>
            <h3 dir="auto">{item.title}</h3>
            {item.description && <p className={styles.description} dir="auto">{item.description}</p>}
            {item.mine && <>
              <details className={styles.edit}>
                <summary>ویرایش پیشنهاد</summary>
                <SuggestionForm key={JSON.stringify([item.title, item.description])}
                  action={saveSuggestion.bind(null, slug, after, item.id, null)} suggestion={item} />
              </details>
              <GiftActionButton action={removeSuggestion.bind(null, slug, after, item.id)} label="حذف پیشنهاد" secondary />
            </>}
          </li>)}
        </ul>
        <GiftPagination path={path} after={after} nextCursor={suggestions.nextCursor} />
      </section>
    </div> : <p role="alert">بارگیری پیشنهادها ممکن نشد. <Link href={path}>تلاش دوباره</Link></p>}
  </ParticipantShell>;
}
