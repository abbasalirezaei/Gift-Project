import '../../management-panel.css';

export default function LoadingRefunds() {
  return <main className="manage-panel" dir="rtl" aria-busy="true">
    <h1>بازپرداخت‌های جشن</h1>
    <p role="status">در حال بارگیری درخواست‌ها…</p>
  </main>;
}
