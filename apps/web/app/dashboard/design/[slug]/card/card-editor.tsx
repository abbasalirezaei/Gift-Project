'use client';

import { translator } from '../../../../account/language';
import { useCallback, useEffect, useId, useReducer, useRef, useState } from 'react';
import { cardStickers, defaultCardBackground, designAssets, stickerNames, MAX_CARD_LAYERS, MAX_CARD_PAGES, type CardDocument, type CardPage, type CardLayer } from '@gift/shared';
import { CelebrationCard } from '../../../../celebrations/card';
import { Button } from '../../../../components';
import type { Celebration } from '../../../../data';
import { Dropdown, TextInput } from '../../../../ui';
import { MediaUpload } from '../../../../media/upload';
import { cardImageUrl, mediaImageUrl } from '../../../../media/urls';
import { cardLayerStyle } from '../../../../celebrations/card-page-presentation';

export type CardSaveResult =
  | { status: 'saved'; version: number; document: CardDocument }
  | { status: 'conflict' }
  | { status: 'error'; message: string };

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

function layerName(layer: CardLayer, index: number, locale: string) {
  const t = translator(locale);
  const number = new Intl.NumberFormat(locale);
  if (layer.type === 'image') return `${t("تصویر", "Image")} ${number.format(index + 1)}`;
  if (layer.type === 'sticker') return `${t("استیکر", "Sticker")} ${stickerLabel(layer.sticker, locale)}`;
  return layer.text.trim().slice(0, 40) || `${t("متن", "Text")} ${number.format(index + 1)}`;
}

function stickerLabel(sticker: keyof typeof stickerNames, locale: string) {
  const id = sticker[0].toUpperCase() + sticker.slice(1);
  return translator(locale)(stickerNames[sticker], id);
}

function assetIds(document: CardDocument) {
  return new Set(document.pages.flatMap(page => page.layers.flatMap(layer => layer.type === 'image' ? [layer.assetId] : [])));
}

import type { AvailableDesignAssets } from '../../asset-availability';

export function CardEditor({ initial, celebration, readOnly, saveAction, locale, availableAssets }: {
  initial: { document: CardDocument; version: number };
  celebration: Celebration;
  readOnly: boolean;
  locale: string;
  availableAssets: AvailableDesignAssets;
  saveAction: (document: CardDocument, version: number) => Promise<CardSaveResult>;
}) {
  const t = translator(locale);
  const number = new Intl.NumberFormat(locale);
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
    return savedAssets.has(id) ? cardImageUrl(celebration.slug, id, true) : mediaImageUrl(id);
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
      setResult({ status: 'error', message: t("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.", "Could not connect to the server. Try again.") });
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
        <h2 id="card-studio-stage-title"> {t("بوم کارت", "Card canvas")} </h2>
        <p>{t("صفحهٔ", "Page")} {number.format(pageIndex + 1)} {t("از", "of")} {number.format(document.pages.length)}</p>
        <a className="studio-jump" href="#card-studio-inspector">{t('تنظیمات کارت', 'Card settings')}</a>
      </div>
      <div className="card-studio-canvas" style={{ backgroundColor: page.background ?? defaultCardBackground }}>
        {pageIndex === 0 && page.background === null && <div className="card-studio-legacy">
          <CelebrationCard theme={celebration.cardTheme} title={celebration.title}
            description={celebration.description} beneficiary={celebration.beneficiary?.displayName} appearance={celebration.appearance} />
        </div>}
        {page.layers.map((item, index) => <button key={item.id} type="button" className="card-studio-layer"
          aria-label={`${t("انتخاب", "Select")} ${layerName(item, index, locale)}`} aria-pressed={item.id === layer?.id}
          onClick={() => setLayerId(item.id)} disabled={uploading}
          style={cardLayerStyle(item)}>{item.type === 'image' ? <img className="card-studio-image" src={imageUrl(item.assetId)} alt="" referrerPolicy="no-referrer" />
            : <span dir="auto">{item.type === 'text' ? item.text || t("متن خالی", "Empty text") : cardStickers[item.sticker]}</span>}</button>)}
      </div>
      <div className="card-studio-pages" role="group" aria-label={t("صفحه‌های کارت", "Card pages")}>
        {document.pages.map((item, index) => <Button key={item.id} type="button" variant="secondary"
          aria-pressed={item.id === page.id} disabled={uploading} onClick={() => {
            setPageId(item.id);
            setLayerId(item.layers[0]?.id ?? '');
          }}>{t("صفحهٔ", "Page")} {number.format(index + 1)}</Button>)}
        <Button type="button" variant="secondary" disabled={disabled || document.pages.length >= MAX_CARD_PAGES}
          onClick={addPage}> {t("افزودن صفحه", "Add page")} </Button>
      </div>
    </section>

    <section className="card-studio-inspector" id="card-studio-inspector" tabIndex={-1}
      aria-label={t("تنظیمات کارت", "Card settings")} aria-busy={saving}>
      <fieldset disabled={disabled}>
        <legend> {t("پس‌زمینه", "Background")} </legend>
        <div className="card-studio-background">
          <TextInput label={t("رنگ پس‌زمینه", "Background color")} type="color" value={page.background ?? defaultCardBackground}
            onChange={event => changePage(current => ({ ...current, background: event.target.value }))} />
          {designAssets.background.filter(preset => availableAssets.background?.some(asset => asset.id === preset.id) ?? true).map(preset => <Button key={preset.id} type="button" variant="secondary"
            onClick={() => changePage(current => ({ ...current, background: preset.color }))}>{preset.label}</Button>)}
          {page.background !== null && <Button type="button" variant="secondary"
            onClick={() => changePage(current => ({ ...current, background: null }))}> {t("بازنشانی رنگ", "Reset color")} </Button>}
        </div>
      </fieldset>
      <fieldset disabled={disabled}>
        <legend> {t("لایه‌های کارت", "Card layers")} </legend>
        <Button type="button" variant="secondary" disabled={full} onClick={() => addLayer({
          id: crypto.randomUUID(), type: 'text', text: t("متن تازه", "New text"), x: 50, y: 30, color: '#173c32', font: 'sans', size: 32,
        })}> {t("افزودن متن", "Add text")} </Button>
        <div className="card-studio-pages" role="group" aria-label={t("استیکرهای کارت", "Card stickers")}>
          {designAssets.sticker.filter(sticker => availableAssets.sticker?.some(asset => asset.id === sticker.id) ?? true).map(({ id: sticker }) => <Button key={sticker}
            type="button" variant="secondary" disabled={full} aria-label={`${t("افزودن استیکر", "Add sticker")} ${stickerLabel(sticker, locale)}`}
            onClick={() => addLayer({ id: crypto.randomUUID(), type: 'sticker', sticker, size: 44, x: 50, y: 50 })}>
            {cardStickers[sticker]} {stickerLabel(sticker, locale)}
          </Button>)}
        </div>
        {!layer && <p> {t("یک لایه اضافه یا انتخاب کنید.", "Add or select a layer.")} </p>}
        {page.layers.length > 0 && <Dropdown label={t("انتخاب لایه", "Select a layer")} value={layer?.id ?? ''} onChange={event => setLayerId(event.target.value)}>
          <option value="" disabled> {t("انتخاب کنید", "Choose a layer")} </option>
          {page.layers.map((item, index) => <option key={item.id} value={item.id}>{layerName(item, index, locale)}</option>)}
        </Dropdown>}
        {layer && <>
          <div className="card-studio-pages">
            <Button type="button" variant="secondary" disabled={layerIndex === page.layers.length - 1} onClick={() => moveLayer(1)}> {t("یک لایه جلو", "Bring forward")} </Button>
            <Button type="button" variant="secondary" disabled={layerIndex === 0} onClick={() => moveLayer(-1)}> {t("یک لایه عقب", "Send backward")} </Button>
            <Button type="button" variant="secondary" onClick={() => {
              changePage(current => ({ ...current, layers: current.layers.filter(item => item.id !== layer.id) }));
              setLayerId(page.layers.filter(item => item.id !== layer.id).at(-1)?.id ?? '');
            }}> {t("برداشتن لایه", "Remove layer")} </Button>
          </div>
          {layer.type === 'text' && <>
          <div className="card-studio-field"><label htmlFor={`${fieldId}-text`}> {t("متن کارت", "Card text")} </label>
            <textarea id={`${fieldId}-text`} dir="auto" rows={3} maxLength={500} value={layer.text}
              onChange={event => { const text = event.target.value; changeLayer(item => item.type === 'text' ? { ...item, text } : item); }} />
          </div>
          <div className="card-studio-fields">
            <Dropdown label={t("قلم متن", "Font")} value={layer.font}
              onChange={event => { const font = designAssets.font.find(option => option.id === event.target.value)?.id ?? "sans"; changeLayer(item => item.type === 'text' ? { ...item, font } : item); }}>
              {designAssets.font.filter(font => font.id === layer.font || (availableAssets.font?.some(asset => asset.id === font.id) ?? true))
                .map(font => <option key={font.id} value={font.id}>{t(font.label, font.englishLabel)}</option>)}
            </Dropdown>
            <TextInput label={t("رنگ متن", "Text color")} type="color" value={layer.color} onChange={event => {
              const color = event.target.value; changeLayer(item => item.type === 'text' ? { ...item, color } : item);
            }} />
          </div>
          </>}
          <div className="card-studio-fields">
            <div className="card-studio-field"><span><label htmlFor={`${fieldId}-size`}>{layer.type === 'text' ? t("اندازهٔ متن", "Text size") : layer.type === 'sticker' ? t("اندازهٔ استیکر", "Sticker size") : t("عرض تصویر", "Image width")}</label> <output aria-hidden="true">{number.format(layer.type === 'image' ? layer.width : layer.size)}</output></span>
              <input id={`${fieldId}-size`} type="range" min={10} max={layer.type === 'image' ? 100 : 96} value={layer.type === 'image' ? layer.width : layer.size} onChange={event => {
                const value = event.target.valueAsNumber; changeLayer(item => item.type === 'image' ? { ...item, width: value } : { ...item, size: value });
              }} />
            </div>
            <div className="card-studio-field"><span><label htmlFor={`${fieldId}-x`}> {t("موقعیت افقی", "Horizontal position")} </label> <output aria-hidden="true">{number.format(layer.x)}{t("٪", "%")}</output></span>
              <input id={`${fieldId}-x`} dir="ltr" type="range" min={0} max={100} value={layer.x} onChange={event => {
                const x = event.target.valueAsNumber; changeLayer(item => ({ ...item, x }));
              }} />
            </div>
            <div className="card-studio-field"><span><label htmlFor={`${fieldId}-y`}> {t("موقعیت عمودی", "Vertical position")} </label> <output aria-hidden="true">{number.format(layer.y)}{t("٪", "%")}</output></span>
              <input id={`${fieldId}-y`} dir="ltr" type="range" min={0} max={100} value={layer.y} onChange={event => {
                const y = event.target.valueAsNumber; changeLayer(item => ({ ...item, y }));
              }} />
            </div>
          </div>
        </>}
      </fieldset>
      {!readOnly && (!full || uploading) && <details>
        <summary> {t("افزودن تصویر به کارت", "Add an image to the card")} </summary>
        <fieldset disabled={saving}><MediaUpload key={page.id} onBusyChange={setUploading} onUploaded={assetId => addLayer({
          id: crypto.randomUUID(), type: 'image', assetId, width: 40, x: 50, y: 50,
        })} /></fieldset>
      </details>}
      <div className="card-studio-save">
        <div className="card-studio-pages" role="group" aria-label={t("تاریخچهٔ تغییرات", "Edit history")}>
          <Button type="button" variant="secondary" disabled={disabled || !history.past.length} onClick={() => travel('undo')}> {t("واگرد", "Undo")} </Button>
          <Button type="button" variant="secondary" disabled={disabled || !history.future.length} onClick={() => travel('redo')}> {t("بازانجام", "Redo")} </Button>
        </div>
        {readOnly && <p role="status"> {t("این جشن بسته شده و کارت آن فقط قابل مشاهده است.", "This celebration is closed and the card is read-only.")} </p>}
        {!readOnly && (!result || result.status === 'saved') && <p className="studio-save-state" role="status">
          {saving ? t("در حال ذخیره…", "Saving…") : dirty ? t("در انتظار ذخیرهٔ خودکار…", "Waiting to autosave…") : result?.status === 'saved' ? t("کارت ذخیره شد.", "Card saved.") : t("تغییر ذخیره‌نشده‌ای وجود ندارد.", "No unsaved changes.")}
        </p>}
        {result?.status === 'error' && <p className="card-studio-alert" role="alert">{result.message}</p>}
        {result?.status === 'conflict' && <div className="card-studio-alert">
          <p role="alert"> {t("نسخهٔ کارت تغییر کرده است. تغییرات این تب هنوز باقی است. برای ادامه، متن تغییرکرده را کپی کنید و نسخهٔ ذخیره‌شده را بارگیری کنید.", "A newer version of the card is available. Copy your edited text before loading the saved version.")} </p>
          <Button type="button" variant="secondary" onClick={() => {
            if (window.confirm(t("با بارگیری نسخهٔ ذخیره‌شده، تغییرات این تب کنار گذاشته می‌شوند. ادامه می‌دهید؟", "Loading the saved version discards your edits in this tab. Continue?"))) {
              allowUnload.current = true;
              window.location.reload();
            }
          }}> {t("بارگیری نسخهٔ ذخیره‌شده", "Load saved version")} </Button>
        </div>}
        <Button type="button" disabled={disabled || saving || !dirty || result?.status === 'conflict'} onClick={save}>
          {saving ? t("در حال ذخیره…", "Saving…") : t("ذخیرهٔ کارت", "Save card")}
        </Button>
      </div>
    </section>
  </div>;
}
