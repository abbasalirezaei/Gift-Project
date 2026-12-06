import Link from 'next/link';
import { templateArtwork } from '../../celebrations/template-artwork';
import { occasionCatalog } from '../../occasion-catalog';
import { Brand } from '../../components';
import { cardThemes, CelebrationCard } from '../../celebrations/card';
import { giftApi } from '../../data';
import { selectedCardTheme, selectedDisplayMode } from '../../template-selection';
import '../public.css';
import './gallery.css';

type Occasion = (typeof occasionCatalog)[number];
export type GalleryQuery = Record<string, string | string[] | undefined>;
const number = new Intl.NumberFormat('fa-IR');
const first = (value: GalleryQuery[string]) => typeof value === 'string' ? value : '';
const pageSize = 6;

type GalleryEntry = { premium?: boolean; slug: string; occasionSlug: string; title: string; description: string; theme: Occasion['theme'] };

async function publishedTemplates(entries: readonly Occasion[], kind: 'CARD' | 'BOARD', access: string): Promise<GalleryEntry[] | null> {
  try {
    const response = await giftApi(`templates?kind=${kind}${access === 'premium' ? '&access=PREMIUM' : access === 'free' ? '&access=FREE' : ''}`);
    if (!response.ok) return null;
    const templates: unknown = await response.json();
    if (!Array.isArray(templates)) return null;
    return templates.flatMap((row) => {
      const theme = selectedCardTheme(row?.design?.cardTheme);
      const occasion = entries.find((entry) => entry.slug === row?.occasionCategory?.slug);
      if (!occasion || row.occasionCategory.isActive !== true || row.kind !== kind || !['FREE', 'PREMIUM'].includes(row.access) ||
        !theme || typeof row.slug !== 'string' || typeof row.name !== 'string') return [];
      return [{
        slug: row.slug, premium: row.access === 'PREMIUM',
        occasionSlug: occasion.slug,
        title: row.name,
        description: typeof row.description === 'string' ? row.description : occasion.description,
        theme,
      }];
    });
  } catch {
    return null;
  }
}

export async function Gallery({ query, occasion }: { query: GalleryQuery; occasion?: Occasion }) {
  const q = first(query.q).trim().slice(0, 100);
  const sort = first(query.sort);
  const access = first(query.access);
  const mode = selectedDisplayMode(first(query.mode)) ?? 'CARD';
  const isBoard = mode === 'BOARD';
  const roots = occasionCatalog.filter(({ parentSlug }) => !parentSlug);
  const children = occasion ? occasionCatalog.filter(({ parentSlug }) => parentSlug === occasion.slug) : [];
  const categories = occasion ? [occasion, ...children] : occasionCatalog;
  const published = await publishedTemplates(categories, mode, access);
  const entries: GalleryEntry[] = published ?? (access === 'premium' ? [] : categories).map((category) => ({ ...category, occasionSlug: category.slug }));
  const themeName = (entry: GalleryEntry) => cardThemes.find(([key]) => key === entry.theme)?.[1] ?? '';
  const results = entries.filter((entry) =>
    `${entry.title} ${entry.description} ${themeName(entry)}`.includes(q));
  if (sort === 'title') results.sort((a, b) => a.title.localeCompare(b.title, 'fa'));
  const totalPages = Math.max(1, Math.ceil(results.length / pageSize));
  const page = Math.min(totalPages, Math.max(1, Number.parseInt(first(query.page), 10) || 1));
  const path = occasion ? `/cards/${occasion.slug}` : '/cards';
  function categoryLink(slug?: string) {
    const destination = slug ? `/cards/${slug}` : '/cards';
    return isBoard ? `${destination}?mode=BOARD` : destination;
  }
  function pageLink(index: number) {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (sort) params.set('sort', sort);
    if (access) params.set('access', access);
    if (isBoard) params.set('mode', mode);
    if (index > 1) params.set('page', String(index));
    const suffix = params.toString();
    return suffix ? `${path}?${suffix}#gallery-results` : `${path}#gallery-results`;
  }

  return <div className="public-guide illustrated-gallery" dir="rtl">
    <header className="public-guide-header">
      <nav className="public-guide-width" aria-label="ناوبری گالری">
        <Link href="/" aria-label="هم‌هدیه، صفحهٔ اصلی"><Brand /></Link>
        <Link href={categoryLink()}>همهٔ طرح‌ها</Link>
      </nav>
    </header>
    <main className="public-guide-width public-guide-main">
      <div className="illustrated-gallery-intro">
        <h1>{occasion ? `کارت ${occasion.title}` : 'گالری کارت‌های گروهی'}</h1>
        <p className="public-guide-intro">{occasion?.description ?? 'طرحی برای مناسبت خود انتخاب کنید و با متن دلخواه‌تان آن را شخصی کنید.'}</p>
      </div>
      <div className="occasion-gallery-layout">
        <aside className="occasion-gallery-side" aria-label="دسته‌بندی مناسبت‌ها">
          <Link href={categoryLink()} aria-current={!occasion ? 'page' : undefined}>همهٔ مناسبت‌ها</Link>
          {roots.map(({ slug, title }) => <Link key={slug} href={categoryLink(slug)} aria-current={occasion?.slug === slug ? 'page' : undefined}>{title}</Link>)}
        </aside>
        <section id="gallery-results" aria-label="طرح‌های کارت">
          {occasion?.parentSlug && <p><Link className="text-link" href={categoryLink(occasion.parentSlug)}>دستهٔ اصلی</Link></p>}
          {children.length > 0 && <ul className="occasion-gallery-subcategories">{children.map(({ slug, title }) =>
            <li key={slug}><Link href={categoryLink(slug)}>{title}</Link></li>)}</ul>}
          <form className="occasion-gallery-filters" action={path}>
            <label>جستجو<input maxLength={100} name="q" defaultValue={q} /></label>
            <label>مرتب‌سازی<select name="sort" defaultValue={sort === 'title' ? 'title' : ''}>
              <option value="">ترتیب پیشنهادی</option><option value="title">نام مناسبت</option>
            </select></label>
            <label>دسترسی<select name="access" defaultValue={access === 'premium' || access === 'free' ? access : ''}>
              <option value="">همه</option><option value="free">رایگان</option><option value="premium">پریمیوم</option>
            </select></label>
            <label>نوع طرح<select name="mode" defaultValue={mode}>
              <option value="CARD">جلد کارت</option><option value="BOARD">پس‌زمینهٔ برد</option>
            </select></label>
            <button type="submit">اعمال فیلتر</button>
          </form>
          <p>{number.format(results.length)} نتیجه</p>
          {results.length === 0 && <p>{access === 'premium' ? 'هنوز طرح پریمیومی منتشر نشده است.' : 'طرحی با این جستجو پیدا نشد.'} <Link className="text-link" href={path}>پاک کردن فیلترها</Link></p>}
          <div className="occasion-gallery-grid">
            {results.slice((page - 1) * pageSize, page * pageSize).map((entry) => <article className="occasion-gallery-card" key={`${entry.occasionSlug}:${entry.slug}`}>
              <div className="gallery-thumbnail" aria-hidden="true" data-mode={mode} data-theme={entry.theme}>
                <img src={templateArtwork(entry.theme, isBoard ? 'board' : 'cover', true)} alt="" loading="lazy" decoding="async" />
                <strong dir="auto">{entry.title}</strong>
              </div>
              <div className="occasion-gallery-card-body">
                <h2><Link href={categoryLink(entry.occasionSlug)}>{entry.title}</Link></h2>
                <p>{themeName(entry)} · {entry.premium ? 'پریمیوم' : 'رایگان'}</p>
                <details>
                  <summary>{isBoard ? 'پیش‌نمایش جلد کارت' : 'پیش‌نمایش پس‌زمینهٔ برد'}</summary>
                  <CelebrationCard mode={isBoard ? 'cover' : 'board'} theme={entry.theme} title={entry.title} />
                </details>
                {entry.premium ? <Link className="public-guide-action" href="/dashboard">انتخاب در ویرایشگر جشن</Link> : <Link className="public-guide-action" href={`/create?theme=${entry.theme}&mode=${mode}`}>{isBoard ? 'ساخت برد با این طرح' : 'ساخت کارت با این طرح'}</Link>}
              </div>
            </article>)}
          </div>
          {totalPages > 1 && <nav className="occasion-gallery-pagination" aria-label="صفحه‌های نتایج">
            {page > 1 && <Link href={pageLink(page - 1)}>قبلی</Link>}
            <span>صفحهٔ {number.format(page)} از {number.format(totalPages)}</span>
            {page < totalPages && <Link href={pageLink(page + 1)}>بعدی</Link>}
          </nav>}
          {occasion && <details className="occasion-gallery-faq">
            <summary>چطور کارت {occasion.title} را بسازم؟</summary>
            <p>طرح را انتخاب کنید، نام دریافت‌کننده و عنوان کارت را بنویسید و پیوند کارت را برای همراهان بفرستید.</p>
          </details>}
        </section>
      </div>
    </main>
    <footer className="public-guide-footer">
      <nav className="public-guide-width public-guide-links" aria-label="پیوندهای پایین صفحه">
        <Link href="/help">راهنما</Link>
        <Link href="/privacy">حریم خصوصی</Link>
        <Link href="/terms">شرایط استفاده</Link>
      </nav>
    </footer>
  </div>;
}
