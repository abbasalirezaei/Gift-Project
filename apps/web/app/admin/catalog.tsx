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

export async function AdminCatalog({ locale, headers, result }: { locale: string; headers: HeadersInit; result?: string }) {
  const t = translator(locale);
  const response = await giftApi('admin/catalog', { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  const data = response?.ok ? await response.json() as { assets: Asset[]; occasions: Occasion[] } : null;
  const categories = { sticker: t('استیکرها', 'Stickers'), background: t('پس‌زمینه‌ها', 'Backgrounds'),
    font: t('فونت‌ها', 'Fonts'), theme: t('تم‌ها', 'Themes') };
  return <AdminShell locale={locale} current="catalog" title={t('دارایی‌ها و مناسبت‌ها', 'Assets and occasions')}>
    {result === 'saved' && <p role="status">{t('تغییر ذخیره شد.', 'Change saved.')}</p>}
    {result === 'error' && <p role="alert">{t('ذخیره انجام نشد.', 'Could not save the change.')}</p>}
    {!data ? <p role="alert">{t('دریافت فهرست ممکن نیست.', 'Could not load the catalog.')}</p> : <>
      <section className="admin-section"><h2>{t('دارایی‌های طراحی', 'Design assets')}</h2>
        {Object.entries(categories).map(([category, label]) => <details key={category}>
          <summary>{label}</summary>
          <ul className="admin-list">{data.assets.filter(asset => asset.category === category).map(asset => <li key={asset.id}>
            <p>{asset.label} · <bdi>{asset.id}</bdi></p>
            <form action={saveCatalog.bind(null, 'assets')}>
              <input type="hidden" name="category" value={category} />
              <input type="hidden" name="id" value={asset.id} />
              <input type="hidden" name="active" value={String(!asset.active)} />
              <button>{asset.active ? t('غیرفعال‌کردن', 'Deactivate') : t('فعال‌کردن', 'Activate')}</button>
            </form>
          </li>)}</ul>
        </details>)}
      </section>
      <section className="admin-section"><h2>{t('دسته‌های مناسبت', 'Occasion categories')}</h2>
        <details><summary>{t('دستهٔ تازه', 'New category')}</summary><OccasionForm locale={locale} /></details>
        {data.occasions.map(row => <details key={row.id}><summary><bdi>{row.name}</bdi> · {row.locale}
          {' · '}{row.isActive ? t('فعال', 'Active') : t('غیرفعال', 'Inactive')}</summary>
          <OccasionForm locale={locale} row={row} />
        </details>)}
      </section>
    </>}
  </AdminShell>;
}
