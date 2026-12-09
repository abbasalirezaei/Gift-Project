import { translator } from '../../account/language';
import { browserLanguage } from '../../interface-language';
import Link from 'next/link';
import { templateArtwork } from '../../celebrations/template-artwork';
import { localizedOccasion, occasionCatalog } from '../../occasion-catalog';
import { PublicFooter, PublicHeader } from '../../homepage';
import { cardThemes, CelebrationCard } from '../../celebrations/card';
import { giftApi } from '../../data';
import { selectedCardTheme, selectedDisplayMode } from '../../template-selection';
import '../public.css';
import './gallery.css';

type Occasion = (typeof occasionCatalog)[number];
export type GalleryQuery = Record<string, string | string[] | undefined>;
const first = (value: GalleryQuery[string]) => typeof value === 'string' ? value : '';
const pageSize = 6;

type GalleryEntry = { published?: boolean; premium?: boolean; slug: string; occasionSlug: string; title: string;
  description: string; theme: Occasion['theme']; publishedAt?: string; usageCount?: number };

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
        slug: row.slug, published: true, premium: row.access === 'PREMIUM',
        publishedAt: typeof row.publishedAt === 'string' && Number.isFinite(Date.parse(row.publishedAt)) ? row.publishedAt : undefined,
        usageCount: Number.isSafeInteger(row.usageCount) && row.usageCount >= 0 ? row.usageCount : undefined,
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
  const locale = await browserLanguage();
  const t = translator(locale);
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  const catalog = occasionCatalog.map(entry => localizedOccasion(entry, locale));
  if (occasion) occasion = localizedOccasion(occasion, locale);
  const q = first(query.q).trim().slice(0, 100);
  const sort = first(query.sort);
  const access = first(query.access);
  const mode = selectedDisplayMode(first(query.mode)) ?? 'CARD';
  const isBoard = mode === 'BOARD';
  const roots = catalog.filter(({ parentSlug }) => !parentSlug);
  const children = occasion ? catalog.filter(({ parentSlug }) => parentSlug === occasion.slug) : [];
  const categories = occasion ? [occasion, ...children] : catalog;
  const published = await publishedTemplates(categories, mode, access);
  const entries: GalleryEntry[] = published ?? (access === 'premium' ? [] : categories).map((category) => ({ ...category, occasionSlug: category.slug }));
  const themeName = (entry: GalleryEntry) => t(cardThemes.find(([key]) => key === entry.theme)?.[1] ?? '', { HELLO_BABY: 'Hello Baby', TAZHIB: 'Coral Orbit', HAFT_RANG: 'Paper Fold', GOL_MORGH: 'Lilac Blossom' }[entry.theme]);
  const results = entries.filter((entry) =>
    `${entry.title} ${entry.description} ${themeName(entry)}`.toLocaleLowerCase(locale).includes(q.toLocaleLowerCase(locale)));
  if (sort === 'title') results.sort((a, b) => a.title.localeCompare(b.title, locale));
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

  return <div className="public-guide illustrated-gallery" dir={locale === 'en-US' ? 'ltr' : 'rtl'} lang={locale}>
    <PublicHeader pathname={path} locale={locale} />
    <main className="public-guide-width public-guide-main">
      {occasion && <nav className="gallery-breadcrumb" aria-label={t('مسیر صفحه', 'Breadcrumb')}>
        <Link href={categoryLink()}>{t('همهٔ طرح‌ها', 'All designs')}</Link>
        <span aria-current="page">{occasion.title}</span>
      </nav>}
      <div className="illustrated-gallery-intro">
        <h1>{occasion ? t(`کارت ${occasion.title}`, `${occasion.title} cards`) : t("گالری کارت‌های گروهی", "Group card gallery")}</h1>
        <p className="public-guide-intro">{occasion?.description ?? t("طرحی برای مناسبت خود انتخاب کنید و با متن دلخواه‌تان آن را شخصی کنید.", "Choose a design for your occasion and personalize it with your own text.")}</p>
      </div>
      <div className="occasion-gallery-layout">
        <aside className="occasion-gallery-side" aria-label={t("دسته‌بندی مناسبت‌ها", "Occasion categories")}>
          <Link href={categoryLink()} aria-current={!occasion ? 'page' : undefined}>{t("همهٔ مناسبت‌ها", "All occasions")}</Link>
          {roots.map(({ slug, title }) => <Link key={slug} href={categoryLink(slug)} aria-current={occasion?.slug === slug ? 'page' : undefined}>{title}</Link>)}
        </aside>
        <section id="gallery-results" aria-label={t("طرح‌های کارت", "Card designs")}>
          {occasion?.parentSlug && <p><Link className="text-link" href={categoryLink(occasion.parentSlug)}>{t("دستهٔ اصلی", "Parent category")}</Link></p>}
          {children.length > 0 && <ul className="occasion-gallery-subcategories">{children.map(({ slug, title }) =>
            <li key={slug}><Link href={categoryLink(slug)}>{title}</Link></li>)}</ul>}
          <form className="occasion-gallery-filters" action={path}>
            <label>{t("جستجو", "Search")}<input maxLength={100} name="q" defaultValue={q} /></label>
            <label>{t("مرتب‌سازی", "Sort by")}<select name="sort" defaultValue={sort === 'title' ? 'title' : ''}>
              <option value="">{t("ترتیب پیشنهادی", "Recommended")}</option><option value="title">{t("نام مناسبت", "Occasion name")}</option>
            </select></label>
            <label>{t("دسترسی", "Access")}<select name="access" defaultValue={access === 'premium' || access === 'free' ? access : ''}>
              <option value="">{t("همه", "All")}</option><option value="free">{t("رایگان", "Free")}</option><option value="premium">{t("پریمیوم", "Premium")}</option>
            </select></label>
            <label>{t("نوع طرح", "Design type")}<select name="mode" defaultValue={mode}>
              <option value="CARD">{t("جلد کارت", "Card cover")}</option><option value="BOARD">{t("پس‌زمینهٔ برد", "Board background")}</option>
            </select></label>
            <button type="submit">{t("اعمال فیلتر", "Apply filters")}</button>
          </form>
          {published === null && <p role="status" className="gallery-notice">
            {access === 'premium'
              ? t('طرح‌های پریمیوم فعلاً در دسترس نیستند.', 'Premium designs could not be loaded.')
              : t('گالری کامل موقتاً در دسترس نیست. طرح‌های پایه در ادامه آمده‌اند.', 'The full gallery could not be loaded. Basic designs are available below.')}
            {' '}<a className="text-link" href={pageLink(page).split('#')[0]}>{t('تلاش دوباره', 'Try again')}</a>
          </p>}
          {(published !== null || entries.length > 0) && <p className="gallery-results-count">{number.format(results.length)} {t("نتیجه", results.length === 1 ? "result" : "results")}</p>}
          {results.length === 0 && (published !== null || entries.length > 0) && <p className="gallery-empty">{access === 'premium' && !q ? t("هنوز طرح پریمیومی منتشر نشده است.", "No premium designs have been published yet.") : t("طرحی با این جستجو پیدا نشد.", "No designs match your search.")} <Link className="text-link" href={path}>{t("پاک کردن فیلترها", "Clear filters")}</Link></p>}
          <div className="occasion-gallery-grid">
            {results.slice((page - 1) * pageSize, page * pageSize).map((entry) => <article className="occasion-gallery-card" key={`${entry.occasionSlug}:${entry.slug}`}>
              <div className="gallery-thumbnail" aria-hidden="true" data-mode={mode} data-theme={entry.theme}>
                <img src={templateArtwork(entry.theme, isBoard ? 'board' : 'cover', true)} alt="" loading="lazy" decoding="async" />
                <strong dir="auto">{entry.title}</strong>
              </div>
              <div className="occasion-gallery-card-body">
                <h2 dir="auto"><Link href={categoryLink(entry.occasionSlug)}>{entry.title}</Link></h2>
                {entry.description && <p className="gallery-design-description" dir="auto">{entry.description}</p>}
                <p>{themeName(entry)} · {entry.premium ? t("پریمیوم", "Premium") : t("رایگان", "Free")}</p>
                {entry.publishedAt && <p>{t('انتشار', 'Published')} <time dateTime={entry.publishedAt}>{date.format(new Date(entry.publishedAt))}</time></p>}
                {entry.usageCount !== undefined && <p>{t('دفعات استفاده', 'Times used')} <bdi>{number.format(entry.usageCount)}</bdi></p>}
                <details>
                  <summary>{isBoard ? t("پیش‌نمایش جلد کارت", "Preview card cover") : t("پیش‌نمایش پس‌زمینهٔ برد", "Preview board background")}</summary>
                  <CelebrationCard mode={isBoard ? 'cover' : 'board'} theme={entry.theme} title={entry.title} />
                </details>
                {entry.premium ? <>
                  <p>{t('نیازمند پلن پریمیوم فعال برای جشن', 'Requires an active premium plan for the celebration')}</p>
                  <Link className="public-guide-action" href="/dashboard">{t("انتخاب جشن", "Choose a celebration")}</Link>
                </> : <Link className="public-guide-action" href={`/create?${new URLSearchParams({
                  theme: entry.theme, mode, ...(entry.published && { template: entry.slug }),
                })}`}>{isBoard ? t("ساخت برد با این طرح", "Create a board with this design") : t("ساخت کارت با این طرح", "Create a card with this design")}</Link>}
              </div>
            </article>)}
          </div>
          {totalPages > 1 && <nav className="occasion-gallery-pagination" aria-label={t("صفحه‌های نتایج", "Result pages")}>
            {page > 1 && <Link href={pageLink(page - 1)}>{t("قبلی", "Previous")}</Link>}
            <span>{t(`صفحهٔ ${number.format(page)} از ${number.format(totalPages)}`, `Page ${number.format(page)} of ${number.format(totalPages)}`)}</span>
            {page < totalPages && <Link href={pageLink(page + 1)}>{t("بعدی", "Next")}</Link>}
          </nav>}
          {occasion && <details className="occasion-gallery-faq">
            <summary>{t(`چطور کارت ${occasion.title} را بسازم؟`, `How do I make a ${occasion.title} card?`)}</summary>
            <p>{t("طرح را انتخاب کنید، نام دریافت‌کننده و عنوان کارت را بنویسید و پیوند کارت را برای همراهان بفرستید.", "Choose a design, enter the recipient's name and card title, and share the card link with participants.")}</p>
          </details>}
        </section>
      </div>
    </main>
    <PublicFooter locale={locale} />
  </div>;
}
