import '../management-panel.css';

export default function LoadingFinances() {
  return <main className="manage-panel" dir="rtl" aria-busy="true">
    <h1>خلاصهٔ مالی</h1>
    <p role="status">در حال بارگیری اطلاعات مالی…</p>
  </main>;
}
