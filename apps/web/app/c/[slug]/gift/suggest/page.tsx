import { translator } from '../../../../account/language';
import { browserLanguage } from '../../../../interface-language';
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
  const locale = await browserLanguage();
  const t = translator(locale);
  const { base, endpoint, path } = giftPaths(slug, 'gift/suggest');
  const headers = await giftSession(path);
  const suggestions = await readParticipantGift<SuggestionPage>(`${endpoint}/suggestions${giftQuery(after)}`, path, headers);
  const requestId = randomUUID();
  const status = result === 'created' ? t("پیشنهاد ثبت شد.", "Suggestion saved.") : result === 'updated' ? t("پیشنهاد به‌روز شد.", "Suggestion updated.") : result === 'removed' ? t("پیشنهاد حذف شد.", "Suggestion removed.") : '';
  return <ParticipantShell locale={locale} base={base} mode="suggest">
    {status && <p className={styles.status} role="status">{status}</p>}
    {suggestions ? <div className={styles.workspace}>
      <section className={styles.panel} aria-labelledby="gift-new-title">
        <h2 id="gift-new-title"> {t("پیشنهاد تازه", "New suggestion")} </h2>
        <SuggestionForm key={requestId} action={saveSuggestion.bind(null, slug, after, null, requestId)} />
      </section>
      <section aria-labelledby="gift-suggestions-title">
        <h2 id="gift-suggestions-title"> {t("پیشنهادها", "Suggestions")} </h2>
        {!suggestions.items.length && <p className={styles.empty}>{after ? t("این صفحه پیشنهادی ندارد.", "There are no suggestions on this page.") : t("هنوز پیشنهادی ثبت نشده است.", "There are no suggestions yet.")}</p>}
        <ul className={styles.options}>
          {suggestions.items.map(item => <li key={item.id} className={styles.panel}>
            <h3 dir="auto">{item.title}</h3>
            {item.description && <p className={styles.description} dir="auto">{item.description}</p>}
            {item.mine && <>
              <details className={styles.edit}>
                <summary> {t("ویرایش پیشنهاد", "Edit suggestion")} </summary>
                <SuggestionForm key={JSON.stringify([item.title, item.description])}
                  action={saveSuggestion.bind(null, slug, after, item.id, null)} suggestion={item} />
              </details>
              <GiftActionButton action={removeSuggestion.bind(null, slug, after, item.id)} label={t("حذف پیشنهاد", "Remove suggestion")} secondary />
            </>}
          </li>)}
        </ul>
        <GiftPagination locale={locale} path={path} after={after} nextCursor={suggestions.nextCursor} />
      </section>
    </div> : <p role="alert"> {t("بارگیری پیشنهادها ممکن نشد.", "Could not load suggestions.")} <Link href={path}> {t("تلاش دوباره", "Try again")} </Link></p>}
  </ParticipantShell>;
}
