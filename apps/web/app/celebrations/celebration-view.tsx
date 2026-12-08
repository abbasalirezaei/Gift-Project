import Link from 'next/link';
import type { ReactNode } from 'react';
import { translator } from '../account/language';
import { DesignViewer } from './design-viewer';
import type { Celebration, CelebrationDesignDocument, CelebrationMessagePage } from '../data';

export function CelebrationView({ celebration, draftDesign, ownerLabel, children, loadMore, embedded = false, locale = 'fa-IR' }: {
  celebration: Celebration;
  ownerLabel?: string;
  draftDesign?: CelebrationDesignDocument | null;
  children?: ReactNode;
  loadMore?: (cursor: string) => Promise<CelebrationMessagePage | null>;
  embedded?: boolean;
  locale?: string;
}) {
  const t = translator(locale);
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
      {celebration.gifts && <section aria-label={t('هدیهٔ گروهی', 'Group gift')}><h2>{t('هدیهٔ گروهی', 'Group gift')}</h2>
        {celebration.gifts.goal && <p>{t('هدف جمع‌آوری', 'Goal')}: {giftAmount(celebration.gifts.goal, celebration.gifts.currency, locale)}</p>}
        {celebration.gifts.total !== null && <p>{t('مجموع هدیه‌ها', 'Total gifts')}: {giftAmount(celebration.gifts.total, celebration.gifts.currency, locale)}</p>}
        {celebration.gifts.recent.length > 0 && <details><summary>{t('مبلغ آخرین مشارکت‌ها', 'Recent contribution amounts')}</summary>
          <ul>{celebration.gifts.recent.map(item => <li key={item.id}>{giftAmount(item.amount, celebration.gifts!.currency, locale)}</li>)}</ul>
        </details>}
      </section>}
    </Container>
  );
}

function giftAmount(amount: string, currency: string, locale: string) {
  if (locale === 'en-US') {
    const unit = currency === 'USD' || currency === 'EUR' ? `${currency} cents` : currency;
    return `${new Intl.NumberFormat(locale).format(BigInt(amount))} ${unit}`;
  }
  const unit = currency === 'IRR' ? 'ریال' : currency === 'USD' ? 'سنت آمریکا' : currency === 'EUR' ? 'سنت یورو' : currency;
  return `${new Intl.NumberFormat('fa-IR').format(BigInt(amount))} ${unit}`;
}
