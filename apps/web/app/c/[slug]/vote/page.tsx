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
  return <ParticipantShell base={base} mode="vote">
    {result === 'voted' && <p className={styles.status} role="status">رأی ثبت شد.</p>}
    {result === 'cancelled' && <p className={styles.status} role="status">رأی لغو شد.</p>}
    {vote && <section className={styles.panel} aria-labelledby="vote-status-title">
      <h2 id="vote-status-title">{vote.selectedGift ? 'هدیهٔ نهایی' : 'وضعیت رأی‌گیری'}</h2>
      {vote.selectedGift && <>
        <p dir="auto"><strong>{vote.selectedGift.title}</strong></p>
        {vote.selectedGift.description && <p className={styles.description} dir="auto">{vote.selectedGift.description}</p>}
      </>}
      <p>{vote.open ? 'رأی‌گیری باز است.' : 'رأی‌گیری بسته است.'}</p>
      {vote.suggestionId && <p>رأی شما{choice ? <> <bdi>{choice.title}</bdi> است.</> : ' ثبت شده است.'}</p>}
      {vote.open && vote.suggestionId && <GiftActionButton action={submitVote.bind(null, slug, after, true)} label="لغو رأی" secondary />}
    </section>}
    {vote && suggestions ? <section className={styles.voteList} aria-labelledby="vote-suggestions-title">
      <h2 id="vote-suggestions-title">پیشنهادها</h2>
      {!suggestions.items.length && <p className={styles.empty}>{after ? 'این صفحه پیشنهادی ندارد.' : 'هنوز پیشنهادی ثبت نشده است.'}</p>}
      {!!suggestions.items.length && (ballotOpen
        ? <Ballot action={submitVote.bind(null, slug, after, false)} items={suggestions.items} />
        : <ul className={styles.options}>
          {suggestions.items.map(item => <li key={item.id} className={styles.panel} data-chosen={item.id === vote.suggestionId}>
            <h3 dir="auto">{item.title}</h3>
            {item.description && <p className={styles.description} dir="auto">{item.description}</p>}
          </li>)}
        </ul>)}
      <GiftPagination path={path} after={after} nextCursor={suggestions.nextCursor} />
    </section> : <p role="alert">بارگیری رأی‌گیری ممکن نشد. <Link href={path}>تلاش دوباره</Link></p>}
  </ParticipantShell>;
}
