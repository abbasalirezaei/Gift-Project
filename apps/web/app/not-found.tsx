import Link from 'next/link';

export default function NotFound() {
  return (
    <main>
      <h1>صفحه پیدا نشد</h1>
      <p>ممکن است نشانی تغییر کرده باشد. از صفحهٔ اصلی مسیر دیگری را انتخاب کنید.</p>
      <Link className="text-link" href="/">بازگشت به صفحهٔ اصلی</Link>
    </main>
  );
}
