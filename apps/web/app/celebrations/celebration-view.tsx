import Link from 'next/link';
import type { ReactNode } from 'react';
import { DesignViewer } from './design-viewer';
import type { Celebration, CelebrationDesignDocument, CelebrationMessagePage } from '../data';

export function CelebrationView({ celebration, draftDesign, ownerLabel, children, loadMore, embedded = false }: {
  celebration: Celebration;
  ownerLabel?: string;
  draftDesign?: CelebrationDesignDocument | null;
  children?: ReactNode;
  loadMore?: (cursor: string) => Promise<CelebrationMessagePage | null>;
  embedded?: boolean;
}) {
  const Container = embedded ? 'section' : 'main';
  return (
    <Container className="celebration-page">
      {!embedded && <nav className="celebration-nav" aria-label="ناوبری جشن">
        <Link href={ownerLabel ? '/dashboard' : '/'}>{ownerLabel ? 'بازگشت به داشبورد' : 'جشن‌های عمومی'}</Link>
        {ownerLabel && <span>{ownerLabel}</span>}
      </nav>}
      <DesignViewer celebration={celebration} draftDesign={draftDesign} loadMore={loadMore} />
      {children}
      {!embedded && celebration.thanks && <section aria-label="پیام تشکر دریافت‌کننده">
        <h2>پیام تشکر دریافت‌کننده</h2><p dir="auto">{celebration.thanks}</p>
      </section>}
      {celebration.gifts && <section aria-label="هدیهٔ گروهی"><h2>هدیهٔ گروهی</h2>
        {celebration.gifts.goal && <p>هدف جمع‌آوری: {giftAmount(celebration.gifts.goal, celebration.gifts.currency)}</p>}
        {celebration.gifts.total !== null && <p>مجموع هدیه‌ها: {giftAmount(celebration.gifts.total, celebration.gifts.currency)}</p>}
        {celebration.gifts.recent.length > 0 && <details><summary>مبلغ آخرین مشارکت‌ها</summary>
          <ul>{celebration.gifts.recent.map(item => <li key={item.id}>{giftAmount(item.amount, celebration.gifts!.currency)}</li>)}</ul>
        </details>}
      </section>}
    </Container>
  );
}

function giftAmount(amount: string, currency: string) {
  const unit = currency === 'IRR' ? 'ریال' : currency === 'USD' ? 'سنت آمریکا' : currency === 'EUR' ? 'سنت یورو' : currency;
  return `${new Intl.NumberFormat('fa-IR').format(BigInt(amount))} ${unit}`;
}
