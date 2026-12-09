'use client';

import { useState } from 'react';
import { designAssets } from '@gift/shared';
import type { Celebration } from '../../../data';
import { defaultAppearance, type Appearance } from '../../../celebrations/appearance';
import { CelebrationCard } from '../../../celebrations/card';
import { templateArtwork } from '../../../celebrations/template-artwork';
import { Button } from '../../../components';

const backgrounds = [
  { value: 'HELLO_BABY', label: 'سلام کوچولو', category: 'تولد نوزاد' },
  { value: 'TAZHIB', label: 'مدار مرجانی', category: 'تزئینی' },
  { value: 'HAFT_RANG', label: 'تای کاغذ', category: 'تزئینی' },
  { value: 'GOL_MORGH', label: 'شکوفهٔ یاسی', category: 'طبیعت' },
] as const;
const icons = [['', 'بدون نماد'], ['✦', 'درخشش'], ['♥', 'قلب'], ['❀', 'گل'], ['☀', 'خورشید'], ['★', 'ستاره']] as const;

type LibraryItem = { id: string; name: string };
export function AppearanceEditor({ celebration, save, templates, storeTemplate, loadTemplate }: {
  templates: LibraryItem[];
  storeTemplate: (name: string, appearance: Appearance) => Promise<LibraryItem | null>;
  loadTemplate: (id: string) => Promise<Appearance | null>;
  celebration: Celebration;
  save: (appearance: Appearance) => Promise<string | null>;
}) {
  const [draft, setDraft] = useState(celebration.appearance ?? defaultAppearance);
  const [library, setLibrary] = useState(templates);
  const [templateName, setTemplateName] = useState('');

  async function useLibrary(id?: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (id) {
        const saved = await loadTemplate(id);
        if (!saved) throw new Error();
        setDraft(saved);
        setNotice('قالب در پیش‌نمایش اعمال شد. برای ثبت، طرح را ذخیره کنید.');
      } else {
        const saved = await storeTemplate(templateName.trim(), { ...draft, background: draft.background || celebration.cardTheme || 'TAZHIB' });
        if (!saved) throw new Error();
        setLibrary(previous => [saved, ...previous]);
        setTemplateName('');
        setNotice('قالب در کتابخانهٔ شخصی ذخیره شد.');
      }
    } catch {
      setError('دسترسی به قالب شخصی ممکن نشد. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  }
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const mode = celebration.displayMode === 'BOARD' ? 'board' : 'cover';
  const printedGreeting = !draft.upload && (draft.background || celebration.cardTheme) === 'HELLO_BABY';
  const filtered = backgrounds.filter((item) =>
    (!category || category === item.category) && `${item.label} ${item.category}`.includes(search.trim()));

  function update<K extends keyof Appearance>(key: K, value: Appearance[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setNotice('');
    setError('');
  }

  async function upload(file?: File) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 65_536) {
      setError('یک تصویر PNG، JPEG یا WebP تا ۶۴ کیلوبایت انتخاب کنید.');
      return;
    }
    setReadingImage(true);
    try {
      const bitmap = await createImageBitmap(file);
      const fits = bitmap.width <= 4096 && bitmap.height <= 4096;
      bitmap.close();
      if (!fits) throw new Error('dimensions');
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject();
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      update('upload', image);
    } catch {
      setError('تصویر خوانده نشد یا طول و عرض آن بیش از ۴۰۹۶ پیکسل است.');
    } finally {
      setReadingImage(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || readingImage) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const issue = await save(draft);
      if (issue) setError(issue);
      else setNotice('طرح ذخیره شد.');
    } catch {
      setError('ذخیرهٔ طرح انجام نشد. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="appearance-columns">
      <form className="appearance-form" onSubmit={submit}>
        <fieldset disabled={busy || readingImage}>
          <legend>قالب‌های شخصی من</legend>
          <label>نام قالب<input maxLength={120} value={templateName} onChange={event => setTemplateName(event.target.value)} /></label>
          <button type="button" disabled={!templateName.trim()} onClick={() => void useLibrary()}>ذخیرهٔ طرح فعلی در کتابخانه</button>
          {library.map(item => <button type="button" key={item.id} onClick={() => void useLibrary(item.id)}>{item.name}</button>)}
        </fieldset>
        <fieldset id="appearance-background" disabled={busy || readingImage}>
          <legend>پس‌زمینه</legend>
          <div className="appearance-fields">
            <label>جستجوی تصویر<input value={search} onChange={(event) => setSearch(event.target.value)} /></label>
            <label>دسته‌بندی<select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">همه</option><option>تزئینی</option><option>طبیعت</option><option>تولد نوزاد</option>
            </select></label>
          </div>
          <div className="appearance-backgrounds" role="group" aria-label="تصاویر پس‌زمینه">
            <button type="button" aria-pressed={!draft.upload && !draft.background} onClick={() => { update('background', ''); update('upload', null); }}>طرح جشن</button>
            {filtered.map((item) => <button key={item.value} type="button" aria-pressed={!draft.upload && draft.background === item.value}
              onClick={() => { update('background', item.value); update('upload', null); }}>
              <span aria-hidden="true" style={{ backgroundImage: `url("${templateArtwork(item.value, mode)}")` }} />
              {item.label}
            </button>)}
          </div>
          {filtered.length === 0 && <p role="status">تصویری برای این جستجو پیدا نشد.</p>}
          <div className="appearance-fields">
            <label>بارگذاری تصویر <small>PNG، JPEG یا WebP، حداکثر ۶۴ کیلوبایت</small>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
                void upload(event.target.files?.[0]);
                event.target.value = '';
              }} />
            </label>
            <label>اندازهٔ تصویر<select value={draft.fit} onChange={(event) => update('fit', event.target.value as Appearance['fit'])}>
              <option value="cover">پر کردن کادر</option><option value="contain">نمایش کامل تصویر</option><option value="fill">کشیدن تا لبه‌ها</option>
            </select></label>
            <label>بافت پس‌زمینه<select value={draft.pattern ?? 'none'} onChange={event => update('pattern', event.target.value as Appearance['pattern'])}>
              <option value="none">ساده</option><option value="dots">نقطه‌ای</option><option value="lines">خطوط مورب</option>
            </select></label>
          </div>
          {draft.upload && <button type="button" onClick={() => update('upload', null)}>حذف تصویر بارگذاری‌شده</button>}
        </fieldset>
        <fieldset id="appearance-copy" disabled={busy}>
          <legend>متن و نماد</legend>
          {printedGreeting && <p>«سلام کوچولو» روی طرح چاپ شده است. یادداشت خودتان را در کادر تقدیم‌نامه بنویسید.</p>}
          <div className="appearance-fields">
            <label>عنوان<input dir="auto" value={draft.title} placeholder={celebration.title} maxLength={120} onChange={(event) => update('title', event.target.value)} /></label>
            <label>گیرنده<input dir="auto" value={draft.recipient} placeholder={celebration.beneficiary?.displayName} maxLength={100} onChange={(event) => update('recipient', event.target.value)} /></label>
            <label>فرستنده<input dir="auto" value={draft.sender} maxLength={100} onChange={(event) => update('sender', event.target.value)} /></label>
            <label>تقدیم‌نامه<textarea dir="auto" rows={3} maxLength={240} value={draft.dedication ?? ''} onChange={(event) => update('dedication', event.target.value)} /></label>
            <label id="appearance-icon">نماد<select value={draft.icon} onChange={(event) => update('icon', event.target.value)}>
              {icons.map(([symbol, label]) => <option key={symbol} value={symbol}>{symbol && `${symbol} `}{label}</option>)}
            </select></label>
            <label>قلم<select value={draft.font} onChange={(event) => update('font', event.target.value as Appearance['font'])}>
              {designAssets.font.map(font => <option key={font.id} value={font.id}>{font.label}</option>)}
            </select></label>
            <label>رنگ متن<input type="color" value={draft.color} onChange={(event) => update('color', event.target.value)} /></label>
            <label>اندازهٔ متن<input type="range" min={16} max={48} value={draft.size} onChange={(event) => update('size', event.target.valueAsNumber)} /></label>
            <label>جای متن<select disabled={printedGreeting && mode === 'cover'} value={printedGreeting && mode === 'cover' ? 'bottom' : draft.position} onChange={(event) => update('position', event.target.value as Appearance['position'])}>
              <option value="top">بالا</option><option value="center">وسط</option><option value="bottom">پایین</option>
            </select></label>
          </div>
        </fieldset>
        <Button type="submit" disabled={busy || readingImage}>{busy ? 'در حال ذخیره…' : 'ذخیرهٔ طرح'}</Button>
        {readingImage && <p role="status">در حال خواندن تصویر…</p>}
        {error && <p className="appearance-error" role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
      </form>
      <aside className="appearance-preview" aria-labelledby="appearance-preview-title">
        <h2 id="appearance-preview-title">پیش‌نمایش {mode === 'board' ? 'برد' : 'کارت'}</h2>
        <CelebrationCard mode={mode} title={celebration.title} description={celebration.description}
          beneficiary={celebration.beneficiary?.displayName} theme={celebration.cardTheme} appearance={draft} />
      </aside>
    </div>
  );
}
