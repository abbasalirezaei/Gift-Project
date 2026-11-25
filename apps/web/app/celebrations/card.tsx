import './card.css';

export const cardThemes = [
  ['TAZHIB', 'تذهیب ایرانی'],
  ['HAFT_RANG', 'کاشی هفت‌رنگ'],
  ['GOL_MORGH', 'گل‌ومرغ قاجاری'],
] as const;

export function CelebrationCard({ theme, title, description, beneficiary, pageTitle = false }: {
  theme?: string;
  title: string;
  description?: string | null;
  beneficiary?: string;
  pageTitle?: boolean;
}) {
  const key = cardThemes.find(([id]) => id === theme)?.[0] ?? 'TAZHIB';
  return (
    <div className="celebration-card" data-theme={key}>
      <div className="celebration-card-paper">
        <span className="celebration-card-ornament" aria-hidden="true" />
        {pageTitle ? <h1 className="celebration-card-title">{title}</h1> : <strong className="celebration-card-title">{title}</strong>}
        {beneficiary && <span>برای {beneficiary}</span>}
        {description && <span className="celebration-card-copy">{description}</span>}
      </div>
    </div>
  );
}
