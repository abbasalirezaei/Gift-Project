import '../management-panel.css';

export default function LoadingGiftManagement() {
  return <main className="manage-panel" dir="rtl" aria-busy="true">
    <h1>پیشنهادهای هدیه</h1>
    <p role="status">در حال بارگیری پیشنهادها…</p>
  </main>;
}
