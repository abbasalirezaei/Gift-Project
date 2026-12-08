import '../management-panel.css';

export default function LoadingGiftVotes() {
  return <main className="manage-panel" dir="rtl" aria-busy="true">
    <h1>نتایج رأی‌گیری</h1>
    <p role="status">در حال بارگیری نتایج…</p>
  </main>;
}
