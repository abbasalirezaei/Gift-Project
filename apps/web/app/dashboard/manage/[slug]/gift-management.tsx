import Link from 'next/link';
import type { ReactNode } from 'react';
import { ManagementPage, managementRead } from './management-page';
import './gift-management.css';

type FinalGift = { id: string; title: string; description: string | null };
export type PollResults = {
  open: boolean;
  selectedGift: FinalGift | null;
  canChoose: boolean;
  voteCount: number;
  items: (FinalGift & { votes: number })[];
  nextCursor: string | null;
};
export type GiftSection = 'gift' | 'votes';
export type GiftPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ after?: string; result?: string }>;
};

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const messages: Record<string, string> = {
  removed: 'پیشنهاد حذف شد.',
  opened: 'رأی‌گیری باز شد.',
  closed: 'رأی‌گیری بسته شد.',
  selected: 'هدیهٔ نهایی انتخاب شد.',
};

export const count = new Intl.NumberFormat('fa-IR');

export function giftPanelPath(slug: string, section: GiftSection, after?: string, result?: string) {
  const query = new URLSearchParams();
  if (after && uuid.test(after)) query.set('after', after);
  if (result) query.set('result', result);
  return `/dashboard/manage/${encodeURIComponent(slug)}/${section}${query.size ? `?${query}` : ''}`;
}

export function readPoll(slug: string, after?: string) {
  return managementRead<PollResults>(slug, `gift/votes${typeof after === 'string' && uuid.test(after) ? `?after=${encodeURIComponent(after)}` : ''}`);
}

export function GiftManagementPage({ slug, section, result, after, data, children }: {
  slug: string;
  section: GiftSection;
  result?: string;
  after?: string;
  data: PollResults | null;
  children?: ReactNode;
}) {
  return <ManagementPage current={section} slug={slug} title={section === 'gift' ? 'پیشنهادهای هدیه' : 'نتایج رأی‌گیری'}>
    <nav className="manage-links gift-management-nav" aria-label="مدیریت هدیه">
      <Link href={giftPanelPath(slug, 'gift')} aria-current={section === 'gift' ? 'page' : undefined}>پیشنهادهای هدیه</Link>
      <Link href={giftPanelPath(slug, 'votes')} aria-current={section === 'votes' ? 'page' : undefined}>رأی‌گیری</Link>
    </nav>
    {result && Object.hasOwn(messages, result) && <p className="gift-management-notice" role="status">{messages[result]}</p>}
    {result === 'error' && <p className="form-error" role="alert">تغییر ثبت نشد. وضعیت تازهٔ هدیه و رأی‌گیری را بررسی کنید.</p>}
    {result === 'confirm' && <p className="form-error" role="alert">برای ثبت هدیهٔ نهایی، انتخاب را تأیید کنید.</p>}
    {!data ? <p role="alert">دریافت اطلاعات هدیه ممکن نشد. <Link href={giftPanelPath(slug, section, after)}>تلاش دوباره</Link></p> : <>
      {data.selectedGift && <section className="manage-section gift-management-final" aria-labelledby="final-gift">
        <h2 id="final-gift">هدیهٔ نهایی</h2>
        <p><strong dir="auto">{data.selectedGift.title}</strong></p>
        {data.selectedGift.description && <p className="gift-management-description" dir="auto">{data.selectedGift.description}</p>}
      </section>}
      {children}
      {(after || data.nextCursor) && <nav className="manage-links gift-management-pagination" aria-label="صفحه‌های فهرست هدیه">
        {after && <Link href={giftPanelPath(slug, section)}>ابتدای فهرست</Link>}
        {data.nextCursor && <Link href={giftPanelPath(slug, section, data.nextCursor)}>صفحهٔ بعد</Link>}
      </nav>}
    </>}
  </ManagementPage>;
}
