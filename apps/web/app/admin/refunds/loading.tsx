import '../style.css';

export default function LoadingRefunds() {
  return <main className="admin-page" dir="rtl" aria-busy="true">
    <h1>رسیدگی به بازپرداخت‌ها</h1>
    <p role="status">در حال بارگیری درخواست‌ها…</p>
  </main>;
}
