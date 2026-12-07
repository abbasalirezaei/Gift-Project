'use client';

import { useId, useRef, useState } from 'react';
import { MAX_CARD_LAYERS, MAX_CARD_PAGES, type CardDocument, type CardPage, type CardTextLayer } from '@gift/shared';
import { CelebrationCard } from '../../../../celebrations/card';
import { Button } from '../../../../components';
import type { Celebration } from '../../../../data';
import { Dropdown, TextInput } from '../../../../ui';

export type CardSaveResult =
  | { status: 'saved'; version: number; document: CardDocument }
  | { status: 'conflict' }
  | { status: 'error'; message: string };

const number = new Intl.NumberFormat('fa-IR');
const backgroundColor = '#fffaf1';

function layerName(layer: CardTextLayer, index: number) {
  return layer.text.trim().slice(0, 40) || `متن ${number.format(index + 1)}`;
}

export function CardEditor({ initial, celebration, readOnly, saveAction }: {
  initial: { document: CardDocument; version: number };
  celebration: Celebration;
  readOnly: boolean;
  saveAction: (document: CardDocument, version: number) => Promise<CardSaveResult>;
}) {
  const [document, setDocument] = useState(initial.document);
  const [version, setVersion] = useState(initial.version);
  const [pageId, setPageId] = useState(initial.document.pages[0].id);
  const [layerId, setLayerId] = useState(initial.document.pages[0].layers[0]?.id ?? '');
  const [dirty, setDirty] = useState(false);
  const [result, setResult] = useState<CardSaveResult | null>(null);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const fieldId = useId();
  const pageIndex = document.pages.findIndex(page => page.id === pageId);
  const page = document.pages[pageIndex];
  const layer = page.layers.find(item => item.id === layerId);
  const disabled = readOnly || saving;

  function changePage(update: (page: CardPage) => CardPage) {
    setDocument(current => ({ ...current, pages: current.pages.map(item => item.id === pageId ? update(item) : item) }));
    setDirty(true);
    setResult(current => current?.status === 'conflict' ? current : null);
  }

  function addPage() {
    const next = { id: crypto.randomUUID(), background: null, layers: [] };
    setDocument(current => ({ ...current, pages: [...current.pages, next] }));
    setPageId(next.id);
    setLayerId('');
    setDirty(true);
    setResult(current => current?.status === 'conflict' ? current : null);
  }

  function addText() {
    const next: CardTextLayer = { id: crypto.randomUUID(), type: 'text', text: 'متن تازه',
      x: 50, y: 30, color: '#173c32', font: 'sans', size: 32 };
    changePage(current => ({ ...current, layers: [...current.layers, next] }));
    setLayerId(next.id);
  }

  function changeLayer(updates: Partial<Pick<CardTextLayer, 'text' | 'font' | 'size' | 'color' | 'x' | 'y'>>) {
    changePage(current => ({ ...current, layers: current.layers.map(item => item.id === layerId ? { ...item, ...updates } : item) }));
  }

  async function save() {
    if (lock.current || !dirty || readOnly || result?.status === 'conflict') return;
    lock.current = true;
    setSaving(true);
    setResult(null);
    try {
      const response = await saveAction(document, version);
      setResult(response);
      if (response.status === 'saved') {
        setDocument(response.document);
        setVersion(response.version);
        setDirty(false);
      }
    } catch {
      setResult({ status: 'error', message: 'ارتباط با سرور برقرار نشد. دوباره تلاش کنید.' });
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return <div className="card-studio-workspace">
    <section className="card-studio-stage" aria-labelledby="card-studio-stage-title">
      <div className="card-studio-stage-head">
        <h2 id="card-studio-stage-title">بوم کارت</h2>
        <p>صفحهٔ {number.format(pageIndex + 1)} از {number.format(document.pages.length)}</p>
      </div>
      <div className="card-studio-canvas" style={{ backgroundColor: page.background ?? backgroundColor }}>
        {pageIndex === 0 && page.background === null && <div className="card-studio-legacy">
          <CelebrationCard theme={celebration.cardTheme} title={celebration.title}
            description={celebration.description} beneficiary={celebration.beneficiary?.displayName} appearance={celebration.appearance} />
        </div>}
        {page.layers.map((item, index) => <button key={item.id} type="button" className="card-studio-layer"
          aria-label={`انتخاب ${layerName(item, index)}`} aria-pressed={item.id === layerId}
          onClick={() => setLayerId(item.id)} disabled={saving}
          style={{
            left: `${item.x}%`, top: `${item.y}%`, transform: `translate(-${item.x}%, -${item.y}%)`,
            color: item.color, fontFamily: item.font === 'serif' ? 'Georgia, "Times New Roman", serif' : 'Tahoma, Arial, sans-serif',
            fontSize: `clamp(0.625rem, ${item.size / 4.8}cqi, ${item.size}px)`,
          }}><span dir="auto">{item.text || 'متن خالی'}</span></button>)}
      </div>
      <div className="card-studio-pages" role="group" aria-label="صفحه‌های کارت">
        {document.pages.map((item, index) => <Button key={item.id} type="button" variant="secondary"
          aria-pressed={item.id === pageId} disabled={saving} onClick={() => {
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
          <TextInput label="رنگ پس‌زمینه" type="color" value={page.background ?? backgroundColor}
            onChange={event => changePage(current => ({ ...current, background: event.target.value }))} />
          {page.background !== null && <Button type="button" variant="secondary"
            onClick={() => changePage(current => ({ ...current, background: null }))}>بازنشانی رنگ</Button>}
        </div>
      </fieldset>
      <fieldset disabled={disabled}>
        <legend>متن و تایپوگرافی</legend>
        <Button type="button" variant="secondary" disabled={page.layers.length >= MAX_CARD_LAYERS} onClick={addText}>افزودن متن</Button>
        {!layer && <p>برای نوشتن روی کارت، یک متن اضافه یا انتخاب کنید.</p>}
        {page.layers.length > 1 && <Dropdown label="انتخاب متن" value={layerId} onChange={event => setLayerId(event.target.value)}>
          {page.layers.map((item, index) => <option key={item.id} value={item.id}>{layerName(item, index)}</option>)}
        </Dropdown>}
        {layer && <>
          <div className="card-studio-field"><label htmlFor={`${fieldId}-text`}>متن کارت</label>
            <textarea id={`${fieldId}-text`} dir="auto" rows={3} maxLength={500} value={layer.text}
              onChange={event => changeLayer({ text: event.target.value })} />
          </div>
          <div className="card-studio-fields">
            <Dropdown label="قلم متن" value={layer.font}
              onChange={event => changeLayer({ font: event.target.value === 'serif' ? 'serif' : 'sans' })}>
              <option value="sans">ساده</option>
              <option value="serif">سریف</option>
            </Dropdown>
            <TextInput label="رنگ متن" type="color" value={layer.color} onChange={event => changeLayer({ color: event.target.value })} />
            <div className="card-studio-field"><span><label htmlFor={`${fieldId}-size`}>اندازهٔ متن</label> <output aria-hidden="true">{number.format(layer.size)}</output></span>
              <input id={`${fieldId}-size`} type="range" min={10} max={96} value={layer.size} onChange={event => changeLayer({ size: event.target.valueAsNumber })} />
            </div>
            <div className="card-studio-field"><span><label htmlFor={`${fieldId}-x`}>موقعیت افقی</label> <output aria-hidden="true">{number.format(layer.x)}٪</output></span>
              <input id={`${fieldId}-x`} dir="ltr" type="range" min={0} max={100} value={layer.x} onChange={event => changeLayer({ x: event.target.valueAsNumber })} />
            </div>
            <div className="card-studio-field"><span><label htmlFor={`${fieldId}-y`}>موقعیت عمودی</label> <output aria-hidden="true">{number.format(layer.y)}٪</output></span>
              <input id={`${fieldId}-y`} dir="ltr" type="range" min={0} max={100} value={layer.y} onChange={event => changeLayer({ y: event.target.valueAsNumber })} />
            </div>
          </div>
        </>}
      </fieldset>
      <div className="card-studio-save">
        {readOnly && <p role="status">این جشن بسته شده و کارت آن فقط قابل مشاهده است.</p>}
        {result?.status === 'saved' && <p role="status">کارت ذخیره شد.</p>}
        {result?.status === 'error' && <p className="card-studio-alert" role="alert">{result.message}</p>}
        {result?.status === 'conflict' && <div className="card-studio-alert">
          <p role="alert">نسخهٔ کارت تغییر کرده است. تغییرات این تب هنوز باقی است. برای ادامه، متن تغییرکرده را کپی کنید و نسخهٔ ذخیره‌شده را بارگیری کنید.</p>
          <Button type="button" variant="secondary" onClick={() => {
            if (window.confirm('با بارگیری نسخهٔ ذخیره‌شده، تغییرات این تب کنار گذاشته می‌شوند. ادامه می‌دهید؟')) window.location.reload();
          }}>بارگیری نسخهٔ ذخیره‌شده</Button>
        </div>}
        <Button type="button" disabled={disabled || !dirty || result?.status === 'conflict'} onClick={save}>
          {saving ? 'در حال ذخیره…' : 'ذخیرهٔ کارت'}
        </Button>
      </div>
    </section>
  </div>;
}
