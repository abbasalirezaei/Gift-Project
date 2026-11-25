import Link from 'next/link';
import type { ReactNode } from 'react';
import { CelebrationCard } from './card';
import type { Celebration } from '../data';

export function CelebrationView({ celebration, ownerLabel, children }: {
  celebration: Celebration;
  ownerLabel?: string;
  children?: ReactNode;
}) {
  return (
    <main className="celebration-page">
      <nav className="celebration-nav" aria-label="ناوبری جشن">
        <Link href={ownerLabel ? '/dashboard' : '/'}>{ownerLabel ? 'بازگشت به داشبورد' : 'جشن‌های عمومی'}</Link>
        {ownerLabel && <span>{ownerLabel}</span>}
      </nav>
      <CelebrationCard pageTitle theme={celebration.cardTheme} title={celebration.title}
        description={celebration.description} beneficiary={celebration.beneficiary?.displayName} />
      {children}
    </main>
  );
}
