'use client';

import Link from 'next/link';
import { Button } from './components';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      <h1>صفحه بارگذاری نشد</h1>
      <p>دوباره تلاش کنید یا به صفحهٔ اصلی برگردید.</p>
      <div className="hero-actions">
        <Button type="button" onClick={reset}>تلاش دوباره</Button>
        <Link className="text-link" href="/">صفحهٔ اصلی</Link>
      </div>
    </main>
  );
}
