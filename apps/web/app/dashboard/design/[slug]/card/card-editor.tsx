'use client';

import { useCallback, useEffect, useId, useReducer, useRef, useState } from 'react';
import { cardFonts, cardStickers, defaultCardBackground, designAssets, stickerNames, MAX_CARD_LAYERS, MAX_CARD_PAGES, type CardDocument, type CardPage, type CardLayer } from '@gift/shared';
import { CelebrationCard } from '../../../../celebrations/card';
import { Button } from '../../../../components';
import type { Celebration } from '../../../../data';
import { Dropdown, TextInput } from '../../../../ui';
import { MediaUpload } from '../../../../media/upload';
import { mediaImageUrl } from '../../../../media/urls';

export type CardSaveResult =
  | { status: 'saved'; version: number; document: CardDocument }
  | { status: 'conflict' }
  | { status: 'error'; message: string };

const number = new Intl.NumberFormat('fa-IR');
const apiOrigin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';
const historyLimit = 40;
const autosaveDelay = 1000;

type History = { past: CardDocument[]; present: CardDocument; future: CardDocument[] };
type HistoryAction = { type: 'edit'; update: (value: CardDocument) => CardDocument } | { type: 'undo' | 'redo' };

function historyReducer(state: History, action: HistoryAction): History {
  if (action.type === 'edit') {
    return { past: [...state.past, state.present].slice(-historyLimit), present: action.update(state.present), future: [] };
  }
  if (action.type === 'undo') {
    const previous = state.past.at(-1);
    return previous ? { past: state.past.slice(0, -1), present: previous, future: [state.present, ...state.future] } : state;
  }
  const [next, ...future] = state.future;
  return next ? { past: [...state.past, state.present], present: next, future } : state;
}

function layerName(layer: CardLayer, index: number) {
  if (layer.type === 'image') return `تصویر ${number.format(index + 1)}`;
  if (layer.type === 'sticker') return `استیکر ${stickerNames[layer.sticker]}`;
  return layer.text.trim().slice(0, 40) || `متن ${number.format(index + 1)}`;
}

function assetIds(document: CardDocument) {
  return new Set(document.pages.flatMap(page => page.layers.flatMap(layer => layer.type === 'image' ? [layer.assetId] : [])));
}

export function CardEditor({ initial, celebration, readOnly, saveAction }: {
  initial: { document: CardDocument; version: number };
  celebration: Celebration;
  readOnly: boolean;
  saveAction: (document: CardDocument, version: number) => Promise<CardSaveResult>;
}) {
  const [history, dispatch] = useReducer(historyReducer, { past: [], present: initial.document, future: [] });
  const document = history.present;
  const [savedDocument, setSavedDocument] = useState(initial.document);
  const [version, setVersion] = useState(initial.version);
  const [pageId, setPageId] = useState(initial.document.pages[0].id);
  const [layerId, setLayerId] = useState(initial.document.pages[0].layers[0]?.id ?? '');
  const dirty = savedDocument !== document;
  const [result, setResult] = useState<CardSaveResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savedAssets, setSavedAssets] = useState(() => assetIds(initial.document));
  const lock = useRef(false);
  const allowUnload = useRef(false);
  const fieldId = useId();
  const pageIndex = Math.max(0, document.pages.findIndex(page => page.id === pageId));
  const page = document.pages[pageIndex];
  const layer = page.layers.find(item => item.id === layerId) ?? page.layers.at(-1);
  const layerIndex = page.layers.findIndex(item => item.id === layer?.id);
  const disabled = readOnly || uploading;
  const full = page.layers.length >= MAX_CARD_LAYERS;

  function changeDocument(update: (value: CardDocument) => CardDocument) {
    dispatch({ type: 'edit', update });
    setResult(current => current?.status === 'conflict' ? current : null);
  }

  function travel(type: 'undo' | 'redo') {
    if (disabled) return;
    dispatch({ type });
    setResult(current => current?.status === 'conflict' ? current : null);
  }

  function changePage(update: (page: CardPage) => CardPage) {
    changeDocument(current => ({ ...current, pages: current.pages.map(item => item.id === page.id ? update(item) : item) }));
  }

  function addPage() {
    const next = { id: crypto.randomUUID(), background: null, layers: [] };
    changeDocument(current => ({ ...current, pages: [...current.pages, next] }));
    setPageId(next.id);
    setLayerId('');
  }

  function addLayer(next: CardLayer) {
    if (full || readOnly) return;
    changePage(current => ({ ...current, layers: [...current.layers, next] }));
    setLayerId(next.id);
  }

  function changeLayer(update: (layer: CardLayer) => CardLayer) {
    changePage(current => ({ ...current, layers: current.layers.map(item => item.id === layer?.id ? update(item) : item) }));
  }

  function moveLayer(step: -1 | 1) {
    const target = layerIndex + step;
    if (layerIndex < 0 || target < 0 || target >= page.layers.length) return;
    changePage(current => {
      const layers = [...current.layers];
      [layers[layerIndex], layers[target]] = [layers[target], layers[layerIndex]];
      return { ...current, layers };
    });
  }

  function imageUrl(id: string) {
    return savedAssets.has(id) ? new URL(`/api/owner/celebrations/${encodeURIComponent(celebration.slug)}/card/media/${encodeURIComponent(id)}`, apiOrigin).href : mediaImageUrl(id);
  }

  const save = useCallback(async () => {
    if (lock.current || !dirty || disabled || result?.status === 'conflict') return;
    lock.current = true;
    setSaving(true);
    setResult(null);
    try {
      const response = await saveAction(document, version);
      setResult(response);
      if (response.status === 'saved') {
        setSavedDocument(document);
        setSavedAssets(assetIds(response.document));
        setVersion(response.version);
      }
    } catch {
      setResult({ status: 'error', message: 'ارتباط با سرور برقرار نشد. دوباره تلاش کنید.' });
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }, [dirty, disabled, result?.status, document, version, saveAction]);

  useEffect(() => {
    if (!dirty || disabled || saving || result?.status === 'conflict' || result?.status === 'error') return;
    const timer = window.setTimeout(() => { void save(); }, autosaveDelay);
    return () => window.clearTimeout(timer);
  }, [dirty, disabled, saving, result?.status, save]);

  useEffect(() => {
    if (!dirty) return;
    function guard(event: BeforeUnloadEvent) {
      if (allowUnload.current) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [dirty]);

  return <div className="card-studio-workspace" onKeyDown={event => {
    const target = event.target;
    if (disabled || !(event.ctrlKey || event.metaKey) || event.altKey || !(target instanceof HTMLElement) ||
      target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    travel(key === 'y' || event.shiftKey ? 'redo' : 'undo');
  }}>
    <section className="card-studio-stage" aria-labelledby="card-studio-stage-title">
      <div className="card-studio-stage-head">
        <h2 id="card-studio-stage-title">بوم کارت</h2>
        <p>صفحهٔ {number.format(pageIndex + 1)} از {number.format(document.pages.length)}</p>
      </div>
      <div className="card-studio-canvas" style={{ backgroundColor: page.background ?? defaultCardBackground }}>
        {pageIndex === 0 && page.background === null && <div className="card-studio-legacy">
          <CelebrationCard theme={celebration.cardTheme} title={celebration.title}
            description={celebration.description} beneficiary={celebration.beneficiary?.displayName} appearance={celebration.appearance} />
        </div>}
        {page.layers.map((item, index) => <button key={item.id} type="button" className="card-studio-layer"
          aria-label={`انتخاب ${layerName(item, index)}`} aria-pressed={item.id === layer?.id}
          onClick={() => setLayerId(item.id)} disabled={uploading}
          style={{
            left: `${item.x}%`, top: `${item.y}%`, transform: `translate(-${item.x}%, -${item.y}%)`,
            ...(item.type === 'image' ? { inlineSize: `${item.width}%` } : {
              color: item.type === 'text' ? item.color : 'var(--coral)',
              fontFamily: item.type === 'text' ? cardFonts[item.font] : cardFonts.sans,
              fontSize: `clamp(0.625rem, ${item.size / 4.8}cqi, ${item.size}px)`,
            }),
          }}>{item.type === 'image' ? <img className="card-studio-image" src={imageUrl(item.assetId)} alt="" referrerPolicy="no-referrer" />
            : <span dir="auto">{item.type === 'text' ? item.text || 'متن خالی' : cardStickers[item.sticker]}</span>}</button>)}
      </div>
      <div className="card-studio-pages" role="group" aria-label="صفحه‌های کارت">
        {document.pages.map((item, index) => <Button key={item.id} type="button" variant="secondary"
          aria-pressed={item.id === page.id} disabled={uploading} onClick={() => {
            setPageId(item.id);
            setLayerId(item.layers[0]?.id ?? '');
          }}>صفحهٔ {number.format(index + 1)}</Button>)}
        <Button type="button" variant="secondary" disabled={disabled || document.pages.length >= MAX_CARD_PAGES}
          onClick={addPage}>افزودن صفحه</Button>
      </div>
    </section>

    <section className="card-studio-inspector" aria-label="تنظیمات کارت" aria-busy={saving}>
      <fieldset disabled={disabled}>
        <legend>پس‌زمینه</legend>
        <div className="card-studio-background">
          <TextInput label="رنگ پس‌زمینه" type="color" value={page.background ?? defaultCardBackground}
            onChange={event => changePage(current => ({ ...current, background: event.target.value }))} />
          {designAssets.background.map(preset => <Button key={preset.id} type="button" variant="secondary"
            onClick={() => changePage(current => ({ ...current, background: preset.color }))}>{preset.label}</Button>)}
          {page.background !== null && <Button type="button" variant="secondary"
            onClick={() => changePage(current => ({ ...current, background: null }))}>بازنشانی رنگ</Button>}
        </div>
      </fieldset>
      <fieldset disabled={disabled}>
        <legend>لایه‌های کارت</legend>
        <Button type="button" variant="secondary" disabled={full} onClick={() => addLayer({
          id: crypto.randomUUID(), type: 'text', text: 'متن تازه', x: 50, y: 30, color: '#173c32', font: 'sans', size: 32,
        })}>افزودن متن</Button>
        <div className="card-studio-pages" role="group" aria-label="استیکرهای کارت">
          {(Object.keys(cardStickers) as (keyof typeof cardStickers)[]).map(sticker => <Button key={sticker}
            type="button" variant="secondary" disabled={full} aria-label={`افزودن استیکر ${stickerNames[sticker]}`}
            onClick={() => addLayer({ id: crypto.randomUUID(), type: 'sticker', sticker, size: 44, x: 50, y: 50 })}>
            {cardStickers[sticker]} {stickerNames[sticker]}
          </Button>)}
        </div>
        {!layer && <p>یک لایه اضافه یا انتخاب کنید.</p>}
        {page.layers.length > 0 && <Dropdown label="انتخاب لایه" value={layer?.id ?? ''} onChange={event => setLayerId(event.target.value)}>
          <option value="" disabled>انتخاب کنید</option>
          {page.layers.map((item, index) => <option key={item.id} value={item.id}>{layerName(item, index)}</option>)}
        </Dropdown>}
        {layer && <>
          <div className="card-studio-pages">
            <Button type="button" variant="secondary" disabled={layerIndex === page.layers.length - 1} onClick={() => moveLayer(1)}>یک لایه جلو</Button>
            <Button type="button" variant="secondary" disabled={layerIndex === 0} onClick={() => moveLayer(-1)}>یک لایه عقب</Button>
            <Button type="button" variant="secondary" onClick={() => {
              changePage(current => ({ ...current, layers: current.layers.filter(item => item.id !== layer.id) }));
              setLayerId(page.layers.filter(item => item.id !== layer.id).at(-1)?.id ?? '');
            }}>برداشتن لایه</Button>
          </div>
          {layer.type === 'text' && <>
          <div className="card-studio-field"><label htmlFor={`${fieldId}-text`}>متن کارت</label>
            <textarea id={`${fieldId}-text`} dir="auto" rows={3} maxLength={500} value={layer.text}
              onChange={event => { const text = event.target.value; changeLayer(item => item.type === 'text' ? { ...item, text } : item); }} />
          </div>
          <div className="card-studio-fields">
            <Dropdown label="قلم متن" value={layer.font}
              onChange={event => { const font = event.target.value === 'serif' ? 'serif' : 'sans'; changeLayer(item => item.type === 'text' ? { ...item, font } : item); }}>
              {designAssets.font.map(font => <option key={font.id} value={font.id}>{font.label}</option>)}
            </Dropdown>
            <TextInput label="رنگ متن" type="color" value={layer.color} onChange={event => {
              const color = event.target.value; changeLayer(item => item.type === 'text' ? { ...item, color } : item);
            }} />
          </div>
          </>}
          <div className="card-studio-fields">
            <div className="card-studio-field"><span><label htmlFor={`${fieldId}-size`}>{layer.type === 'text' ? 'اندازهٔ متن' : layer.type === 'sticker' ? 'اندازهٔ استیکر' : 'عرض تصویر'}</label> <output aria-hidden="true">{number.format(layer.type === 'image' ? layer.width : layer.size)}</output></span>
              <input id={`${fieldId}-size`} type="range" min={10} max={layer.type === 'image' ? 100 : 96} value={layer.type === 'image' ? layer.width : layer.size} onChange={event => {
                const value = event.target.valueAsNumber; changeLayer(item => item.type === 'image' ? { ...item, width: value } : { ...item, size: value });
              }} />
            </div>
            <div className="card-studio-field"><span><label htmlFor={`${fieldId}-x`}>موقعیت افقی</label> <output aria-hidden="true">{number.format(layer.x)}٪</output></span>
              <input id={`${fieldId}-x`} dir="ltr" type="range" min={0} max={100} value={layer.x} onChange={event => {
                const x = event.target.valueAsNumber; changeLayer(item => ({ ...item, x }));
              }} />
            </div>
            <div className="card-studio-field"><span><label htmlFor={`${fieldId}-y`}>موقعیت عمودی</label> <output aria-hidden="true">{number.format(layer.y)}٪</output></span>
              <input id={`${fieldId}-y`} dir="ltr" type="range" min={0} max={100} value={layer.y} onChange={event => {
                const y = event.target.valueAsNumber; changeLayer(item => ({ ...item, y }));
              }} />
            </div>
          </div>
        </>}
      </fieldset>
      {!readOnly && (!full || uploading) && <details>
        <summary>افزودن تصویر به کارت</summary>
        <fieldset disabled={saving}><MediaUpload key={page.id} onBusyChange={setUploading} onUploaded={assetId => addLayer({
          id: crypto.randomUUID(), type: 'image', assetId, width: 40, x: 50, y: 50,
        })} /></fieldset>
      </details>}
      <div className="card-studio-save">
        <div className="card-studio-pages" role="group" aria-label="تاریخچهٔ تغییرات">
          <Button type="button" variant="secondary" disabled={disabled || !history.past.length} onClick={() => travel('undo')}>واگرد</Button>
          <Button type="button" variant="secondary" disabled={disabled || !history.future.length} onClick={() => travel('redo')}>بازانجام</Button>
        </div>
        {readOnly && <p role="status">این جشن بسته شده و کارت آن فقط قابل مشاهده است.</p>}
        {!readOnly && (!result || result.status === 'saved') && <p role="status">
          {saving ? 'در حال ذخیره…' : dirty ? 'در انتظار ذخیرهٔ خودکار…' : result?.status === 'saved' ? 'کارت ذخیره شد.' : 'تغییر ذخیره‌نشده‌ای وجود ندارد.'}
        </p>}
        {result?.status === 'error' && <p className="card-studio-alert" role="alert">{result.message}</p>}
        {result?.status === 'conflict' && <div className="card-studio-alert">
          <p role="alert">نسخهٔ کارت تغییر کرده است. تغییرات این تب هنوز باقی است. برای ادامه، متن تغییرکرده را کپی کنید و نسخهٔ ذخیره‌شده را بارگیری کنید.</p>
          <Button type="button" variant="secondary" onClick={() => {
            if (window.confirm('با بارگیری نسخهٔ ذخیره‌شده، تغییرات این تب کنار گذاشته می‌شوند. ادامه می‌دهید؟')) {
              allowUnload.current = true;
              window.location.reload();
            }
          }}>بارگیری نسخهٔ ذخیره‌شده</Button>
        </div>}
        <Button type="button" disabled={disabled || saving || !dirty || result?.status === 'conflict'} onClick={save}>
          {saving ? 'در حال ذخیره…' : 'ذخیرهٔ کارت'}
        </Button>
      </div>
    </section>
  </div>;
}
