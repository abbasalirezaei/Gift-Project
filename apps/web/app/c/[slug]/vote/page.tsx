import { translator } from '../../../account/language';
import { browserLanguage } from '../../../interface-language';
import Link from 'next/link';
import { giftApi } from '../../../data';
import { submitVote } from '../gift/actions';
import { giftPaths, giftQuery, giftSession, readParticipantGift, type Suggestion, type SuggestionPage, type VoteState } from '../gift/participant-data';
import { Ballot, GiftActionButton } from '../gift/participant-forms';
import { GiftPagination, ParticipantShell } from '../gift/participant-shell';
import styles from '../gift/participant.module.css';

export const metadata = { title: 'رأی‌گیری هدیه | هم‌هدیه', robots: { index: false } };

export default async function VotePage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ after?: string; result?: string }>;
}) {
  const [{ slug }, { after, result }] = await Promise.all([params, searchParams]);
  const locale = await browserLanguage();
  const t = translator(locale);
  const { base, endpoint, path } = giftPaths(slug, 'vote');
  const headers = await giftSession(path);
  const [vote, suggestions] = await Promise.all([
    readParticipantGift<VoteState>(`${endpoint}/vote`, path, headers),
    readParticipantGift<SuggestionPage>(`${endpoint}/suggestions${giftQuery(after)}`, path, headers),
  ]);
  let choice = suggestions?.items.find(item => item.id === vote?.suggestionId);
  if (!choice && vote?.suggestionId) {
    const response = await giftApi(`${endpoint}/suggestions/${encodeURIComponent(vote.suggestionId)}`, { headers }).catch(() => null);
    if (response?.ok) choice = await response.json() as Suggestion;
  }
  const ballotOpen = vote?.open && !vote.suggestionId;
  return <ParticipantShell locale={locale} base={base} mode="vote">
    {result === 'voted' && <p className={styles.status} role="status"> {t("رأی ثبت شد.", "Vote saved.")} </p>}
    {result === 'cancelled' && <p className={styles.status} role="status"> {t("رأی لغو شد.", "Vote withdrawn.")} </p>}
    {vote && <section className={styles.panel} aria-labelledby="vote-status-title">
      <h2 id="vote-status-title">{vote.selectedGift ? t("هدیهٔ نهایی", "Final gift") : t("وضعیت رأی‌گیری", "Voting status")}</h2>
      {vote.selectedGift && <>
        <p dir="auto"><strong>{vote.selectedGift.title}</strong></p>
        {vote.selectedGift.description && <p className={styles.description} dir="auto">{vote.selectedGift.description}</p>}
      </>}
      <p>{vote.open ? t("رأی‌گیری باز است.", "Voting is open.") : t("رأی‌گیری بسته است.", "Voting is closed.")}</p>
      {vote.suggestionId && <p>{choice ? <>{t('رأی شما', 'Your vote:')} <bdi>{choice.title}</bdi>{t(' است.', '.')}</> : t('رأی شما ثبت شده است.', 'Your vote has been saved.')}</p>}
      {vote.open && vote.suggestionId && <GiftActionButton action={submitVote.bind(null, slug, after, true)} label={t("لغو رأی", "Withdraw vote")} secondary />}
    </section>}
    {vote && suggestions ? <section className={styles.voteList} aria-labelledby="vote-suggestions-title">
      <h2 id="vote-suggestions-title"> {t("پیشنهادها", "Suggestions")} </h2>
      {!suggestions.items.length && <p className={styles.empty}>{after ? t("این صفحه پیشنهادی ندارد.", "There are no suggestions on this page.") : t("هنوز پیشنهادی ثبت نشده است.", "There are no suggestions yet.")}</p>}
      {!!suggestions.items.length && (ballotOpen
        ? <Ballot action={submitVote.bind(null, slug, after, false)} items={suggestions.items} />
        : <ul className={styles.options}>
          {suggestions.items.map(item => <li key={item.id} className={styles.panel} data-chosen={item.id === vote.suggestionId}>
            <h3 dir="auto">{item.title}</h3>
            {item.description && <p className={styles.description} dir="auto">{item.description}</p>}
          </li>)}
        </ul>)}
      <GiftPagination locale={locale} path={path} after={after} nextCursor={suggestions.nextCursor} />
    </section> : <p role="alert"> {t("بارگیری رأی‌گیری ممکن نشد.", "Could not load voting.")} <Link href={path}> {t("تلاش دوباره", "Try again")} </Link></p>}
  </ParticipantShell>;
}
