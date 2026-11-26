import type { ReactNode } from 'react';
import type { ButtonHTMLAttributes } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' };

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return <button className={`button button-${variant} ${className}`.trim()} {...props} />;
}

export function Brand() {
  return <span className="brand"><span className="brand-mark" aria-hidden="true"><span>ه</span></span><span>هم‌هدیه</span></span>;
}

export function ArrowIcon() {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6 6-6-6 6-6" /></svg>;
}

export function SectionIntro({ eyebrow, title, titleId, children }: { eyebrow: string; title: string; titleId?: string; children?: ReactNode }) {
  return <div className="section-intro"><span className="eyebrow">{eyebrow}</span><h2 id={titleId}>{title}</h2>{children && <p>{children}</p>}</div>;
}

export function OccasionIcon({ type }: { type: string }) {
  const icons: Record<string, ReactNode> = {
    BIRTHDAY: <><path d="M6 10h12v10H6z" /><path d="M4 10h16M9 10c-3-1-3-5 0-5 2 0 3 3 3 5m3 0c3-1 3-5 0-5-2 0-3 3-3 5m0 0v10" /></>,
    WEDDING: <><circle cx="9" cy="12" r="5" /><circle cx="15" cy="12" r="5" /><path d="m6 7 3-3 3 3m0 10 3 3 3-3" /></>,
    ANNIVERSARY: <><path d="M12 20S4 15.5 4 9.5C4 6 8.2 4.3 12 8c3.8-3.7 8-2 8 1.5 0 6-8 10.5-8 10.5Z" /></>,
    GRADUATION: <><path d="m3 9 9-5 9 5-9 5-9-5Z" /><path d="M7 12v4c3 2 7 2 10 0v-4m4-3v6" /></>,
    OTHER: <><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8m0-12.8L5.6 18.4" /></>,
  };
  return <svg className="occasion-icon" viewBox="0 0 24 24" aria-hidden="true">{icons[type] ?? icons.OTHER}</svg>;
}

export const occasionLabels: Record<string, string> = {
  BIRTHDAY: 'تولد', WEDDING: 'عروسی', ANNIVERSARY: 'سالگرد', GRADUATION: 'فارغ‌التحصیلی', OTHER: 'یک بهانهٔ دیگر',
};
