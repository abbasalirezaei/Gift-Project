import Link from 'next/link';
import { giftApi, type Celebration } from './data';

export const dynamic = 'force-dynamic';

async function list(): Promise<Celebration[] | null> {
  try {
    const response = await giftApi('celebrations');
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export default async function Home() {
  const celebrations = await list();
  return (
    <main>
      <header><h1>با هم هدیه بدهیم</h1><p>جشن‌ها را پیدا کنید و برای آدم‌های عزیزتان کنار هم جمع شوید.</p></header>
      <section aria-labelledby="celebrations">
        <h2 id="celebrations">جشن‌های عمومی</h2>
        {!celebrations ? <p className="notice" role="status">دسترسی به جشن‌ها موقتاً برقرار نیست.</p> :
          celebrations.length === 0 ? <p className="notice">هنوز جشن عمومی فعالی ثبت نشده است.</p> :
          <ul>{celebrations.map((item) => <li key={item.slug}>
            <Link href={'/celebrations/' + encodeURIComponent(item.slug)}>{item.title}</Link>
            {item.description && <p>{item.description}</p>}
          </li>)}</ul>}
      </section>
    </main>
  );
}
