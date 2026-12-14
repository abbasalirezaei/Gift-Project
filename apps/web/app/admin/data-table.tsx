import { AdminIcon } from './admin-shell';
import type { ReactNode } from 'react';

export function AdminDataTable({ columns, children }: { columns: string[]; children: ReactNode }) {
  return <div className="admin-table-scroll" tabIndex={0} role="region" aria-label={columns.join(' · ')}>
    <table className="admin-data-table">
      <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>;
}

export function AdminBadge({ children, tone }: { children: ReactNode; tone?: 'success' | 'danger' | 'warning' }) {
  return <span className="admin-status-badge" data-tone={tone}>{children}</span>;
}

export function AdminReviewLayout({ queue, detail, detailTitle }: {
  queue: ReactNode; detail: ReactNode; detailTitle: string;
}) {
  return <div className="admin-review-layout">
    <div className="admin-review-queue">{queue}</div>
    <section className="admin-review-detail" aria-labelledby="admin-detail-title">
      <h2 id="admin-detail-title">{detailTitle}</h2>
      {detail}
    </section>
  </div>;
}

export function AdminSummary({ items, locale, icons }: { items: { label: string; value: number | string }[]; icons: string[]; locale: string }) {
  return <dl className="admin-summary">
    {items.map(({ label, value }, i) => <div key={label}>
      <dt><span className="admin-summary-icon"><AdminIcon kind={icons[i]} /></span>{label}</dt>
      <dd>{typeof value === 'number' ? value.toLocaleString(locale) : value}</dd>
    </div>)}
  </dl>;
}
