import Image from 'next/image';
import { occasionCatalog } from '../occasion-catalog';
import { templateArtwork } from '../celebrations/template-artwork';
import { designAssets } from '@gift/shared';
import { AdminBadge } from './data-table';
import { notFound, redirect } from 'next/navigation';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { translator } from '../account/language';
import { AdminShell } from './admin-shell';

type Asset = { category: string; id: string; label: string; active: boolean };
type Occasion = { id: string; slug: string; locale: string; name: string; occasion: string; sortOrder: number; isActive: boolean };
const occasions = ['BIRTHDAY', 'WEDDING', 'ANNIVERSARY', 'GRADUATION', 'OTHER'];

async function saveCatalog(section: 'assets' | 'occasions', form: FormData) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const fields = Object.fromEntries(form);
  const body = section === 'assets'
    ? { category: fields.category, id: fields.id, active: fields.active === 'true' }
    : { slug: fields.slug, locale: fields.locale, name: fields.name, occasion: fields.occasion,
      sortOrder: Number(fields.sortOrder), isActive: fields.isActive === 'on' };
  const response = await giftApi('admin/catalog/' + section, {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json', 'x-gift-admin-action': '1' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  redirect('/admin?tab=catalog&result=' + (response?.ok ? 'saved' : 'error'));
}

function OccasionForm({ locale, row }: { locale: string; row?: Occasion }) {
  const t = translator(locale);
  return <form action={saveCatalog.bind(null, 'occasions')}>
    <label>{t('شناسهٔ دسته', 'Category slug')} <input name="slug" required dir="ltr" maxLength={80}
      pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={row?.slug} readOnly={!!row} /></label>
    <label>{t('زبان', 'Language')} <select name="locale" defaultValue={row?.locale ?? 'fa-IR'} disabled={!!row}>
      <option value="fa-IR">فارسی</option><option value="en-US">English</option>
    </select></label>
    {row && <input type="hidden" name="locale" value={row.locale} />}
    <label>{t('نام دسته', 'Category name')} <input name="name" required maxLength={120} dir="auto" defaultValue={row?.name} /></label>
    <label>{t('مناسبت', 'Occasion')} <select name="occasion" defaultValue={row?.occasion ?? 'BIRTHDAY'}>
      {occasions.map((id, index) => <option key={id} value={id}>
        {t(['تولد', 'عروسی', 'سالگرد', 'فارغ‌التحصیلی', 'سایر'][index], ['Birthday', 'Wedding', 'Anniversary', 'Graduation', 'Other'][index])}
      </option>)}
    </select></label>
    <label>{t('ترتیب نمایش', 'Display order')} <input name="sortOrder" type="number" min={0} max={10000} required defaultValue={row?.sortOrder ?? 0} /></label>
    <label><input type="checkbox" name="isActive" defaultChecked={row?.isActive ?? true} /> {t('فعال', 'Active')}</label>
    <button>{t('ذخیرهٔ دسته', 'Save category')}</button>
  </form>;
}

export async function AdminCatalog({ locale, headers, result, search, category }: { locale: string; headers: HeadersInit; result?: string; search?: string; category?: string }) {
  const t = translator(locale);
  const response = await giftApi('admin/catalog', { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  const data = response?.ok ? await response.json() as { assets: Asset[]; occasions: Occasion[] } : null;
  const categories = { sticker: t('استیکرها', 'Stickers'), background: t('پس‌زمینه‌ها', 'Backgrounds'),
    font: t('فونت‌ها', 'Fonts'), theme: t('تم‌ها', 'Themes') };
  const term = typeof search === 'string' ? search.trim().slice(0, 120) : '';
  const matches = (label: string, id: string) => !term || [label, id].some(value => value.toLocaleLowerCase(locale).includes(term.toLocaleLowerCase(locale)));
  const selectedCategory = typeof category === 'string' && Object.hasOwn(categories, category) ? category : '';
  return <AdminShell locale={locale} current="catalog" title={t('دارایی‌ها و مناسبت‌ها', 'Assets and occasions')}>
    {result === 'saved' && <p role="status">{t('تغییر ذخیره شد.', 'Change saved.')}</p>}
    {result === 'error' && <p role="alert">{t('ذخیره انجام نشد.', 'Could not save the change.')}</p>}
    {!data ? <p role="alert">{t('دریافت فهرست ممکن نیست.', 'Could not load the catalog.')}</p> : <>
      <form className="admin-filters" action="/admin" role="search">
        <input type="hidden" name="tab" value="catalog" />
        <label>{t('جست‌وجوی مناسبت یا دارایی', 'Search occasions or assets')} <input type="search" name="q" maxLength={120} defaultValue={term} /></label>
        <label>{t('نوع دارایی', 'Asset type')} <select name="category" defaultValue={selectedCategory}>
          <option value="">{t('همه', 'All')}</option>
          {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <button className="primary">{t('اعمال فیلتر', 'Apply filters')}</button>
      </form>
      <section className="admin-section"><h2>{t('دسته‌های مناسبت', 'Occasion categories')}</h2>
        <details><summary>{t('دستهٔ تازه', 'New category')}</summary><OccasionForm locale={locale} /></details>
        <div className="admin-occasion-grid">{data.occasions.filter(row => matches(row.name, row.slug)).map(row => {
          const occasion = occasionCatalog.find(value => value.slug === row.slug);
          return <details key={row.id}><summary>
          {occasion && <Image src={templateArtwork(occasion.theme, 'board', true)} alt="" width={320} height={180} />}
          <bdi>{row.name}</bdi> · {row.locale}
          {' · '}{row.isActive ? t('فعال', 'Active') : t('غیرفعال', 'Inactive')}</summary>
          <OccasionForm locale={locale} row={row} />
        </details>; })}</div>
      </section>
      <section className="admin-section"><h2>{t('دارایی‌های طراحی', 'Design assets')}</h2>
        {Object.entries(categories).filter(([key]) => !selectedCategory || selectedCategory === key).map(([category, label]) => <details key={category} open={Boolean(selectedCategory || term)}>
          <summary>{label}</summary>
          <ul className="admin-list admin-card-gallery">{data.assets.filter(asset => asset.category === category && matches(asset.label, asset.id)).map(asset => <li key={asset.id}>
            {category === 'sticker' && <span className="admin-asset-preview" aria-hidden="true">{designAssets.sticker.find(item => item.id === asset.id)?.glyph}</span>}
            {category === 'background' && <span className="admin-asset-preview" aria-hidden="true" style={{ backgroundColor: designAssets.background.find(item => item.id === asset.id)?.color }} />}
            {category === 'font' && <span className="admin-asset-preview" aria-hidden="true" style={{ fontFamily: designAssets.font.find(item => item.id === asset.id)?.family }}>{t('هم‌هدیه', 'Hamhediyeh')}</span>}
            <h3>{asset.label}</h3>
            <p><bdi>{asset.id}</bdi> · <AdminBadge tone={asset.active ? 'success' : 'warning'}>{asset.active ? t('فعال', 'Active') : t('غیرفعال', 'Inactive')}</AdminBadge></p>
            <form action={saveCatalog.bind(null, 'assets')}>
              <input type="hidden" name="category" value={category} />
              <input type="hidden" name="id" value={asset.id} />
              <input type="hidden" name="active" value={String(!asset.active)} />
              <button>{asset.active ? t('غیرفعال‌کردن', 'Deactivate') : t('فعال‌کردن', 'Activate')}</button>
            </form>
          </li>)}</ul>
        </details>)}
      </section>
    </>}
  </AdminShell>;
}
