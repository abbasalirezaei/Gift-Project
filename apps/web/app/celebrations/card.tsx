import './card.css';
import type { CSSProperties } from 'react';
import { cardFonts } from '@gift/shared';
import { appearanceBackground, type Appearance } from './appearance';

export const cardThemes = [
  ['HELLO_BABY', 'سلام کوچولو'],
  ['TAZHIB', 'مدار مرجانی'],
  ['HAFT_RANG', 'تای کاغذ'],
  ['GOL_MORGH', 'شکوفهٔ یاسی'],
] as const;

export function CelebrationCard({ theme, title, description, beneficiary, appearance, pageTitle = false, mode = 'cover', onBoard = false }: {
  theme?: string;
  title: string;
  description?: string | null;
  beneficiary?: string;
  appearance?: Appearance;
  pageTitle?: boolean;
  mode?: 'cover' | 'board';
  onBoard?: boolean;
}) {
  const key = cardThemes.find(([id]) => id === theme)?.[0] ?? 'TAZHIB';
  const displayedTitle = appearance?.title || title;
  const displayedRecipient = appearance?.recipient || beneficiary;
  const printedGreeting = !appearance?.upload && (appearance?.background || key) === 'HELLO_BABY';
  const customStyles = appearance ? {
    '--card-ink': appearance.color,
    '--card-title-size': `${appearance.size}px`,
    '--card-size-ratio': appearance.size / 30,
    fontFamily: appearance.font !== 'sans' && Object.hasOwn(cardFonts, appearance.font) ? cardFonts[appearance.font] : undefined,
    alignItems: printedGreeting && mode === 'cover' ? 'end' : { top: 'start', center: 'center', bottom: 'end' }[appearance.position],
  } : {};
  return (
    <div className="celebration-card" data-theme={key} data-mode={mode} data-custom={appearance ? '' : undefined}
      data-on-board={onBoard ? '' : undefined} data-printed={printedGreeting ? '' : undefined} dir="rtl"
      style={{ ...(onBoard ? {} : appearanceBackground(key, mode, appearance)), ...customStyles } as CSSProperties}>
      <div className="celebration-card-paper">
        {printedGreeting && <span className="printed-greeting-label">سلام کوچولو</span>}
        {appearance?.icon && <span className="celebration-card-icon" aria-hidden="true">{appearance.icon}</span>}
        {pageTitle ? <h1 className="celebration-card-title" dir="auto">{displayedTitle}</h1> : <strong className="celebration-card-title" dir="auto">{displayedTitle}</strong>}
        {displayedRecipient && <span>برای <bdi>{displayedRecipient}</bdi></span>}
        {description && <span className="celebration-card-copy" dir="auto">{description}</span>}
        {appearance?.dedication && <span className="celebration-card-copy" dir="auto">{appearance.dedication}</span>}
        {appearance?.sender && <span>از طرف <bdi>{appearance.sender}</bdi></span>}
      </div>
    </div>
  );
}
