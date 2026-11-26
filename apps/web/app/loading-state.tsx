export function LoadingState({ label = 'در حال بارگذاری…' }: { label?: string }) {
  return (
    <main className="ds-loading">
      <p role="status">{label}</p>
      <div className="ds-loading-grid" aria-hidden="true">
        {[1, 2, 3].map((item) => (
          <div className="ds-card" key={item}>
            <div className="ds-skeleton ds-skeleton-title" />
            <div className="ds-skeleton" />
            <div className="ds-skeleton" />
          </div>
        ))}
      </div>
    </main>
  );
}
