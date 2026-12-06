'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cardThemes, CelebrationCard } from '../celebrations/card';
import { ArrowIcon, occasionLabels } from '../components';
import { saveWizardDraft } from './actions';
import { draftStepError, isWizardDraft, newWizardDraft, wizardSteps, type WizardDraft } from './draft';
import './wizard.css';
import { OptionsForm } from './options-form';
import { formatCreationAmount, formatGiftAmount, type CreationQuote } from './quote';

const visibilityOptions = [
  ['PRIVATE', 'خصوصی', 'فقط از داشبورد خودتان قابل مشاهده است.'],
  ['UNLISTED', 'فقط با پیوند', 'هرکس پیوند جشن را داشته باشد می‌تواند آن را باز کند.'],
  ['PUBLIC', 'عمومی', 'پس از انتشار در فهرست جشن‌های عمومی دیده می‌شود.'],
] as const;
const stepNumbers = ['۱', '۲', '۳'];

type Editor = {
  key: string;
  initialTheme?: string;
  initialMode?: WizardDraft['displayMode'];
  draft: WizardDraft;
};

export function CreationWizard({ accountId, initialTheme, initialMode, quotes }: {
  accountId: string; initialTheme?: string; initialMode?: WizardDraft['displayMode']; quotes: CreationQuote[];
}) {
  const router = useRouter();
  const key = `gift:creation-draft:v1:${accountId}`;
  const [editor, setEditor] = useState<Editor | null>(null);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checkout, setCheckout] = useState<'NOW' | 'LATER'>('LATER');
  const saving = useRef(false);
  const focusHeading = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorMessage = useRef<HTMLParagraphElement>(null);
  const draft = editor?.key === key && editor.initialTheme === initialTheme && editor.initialMode === initialMode ? editor.draft : null;
  const quote = quotes.find(item => item.code === draft?.options.plan);
  const paid = !!quote && quote.amount !== '0';
  const selectedCheckout = !paid ? 'NOW' : quote.testCheckout ? checkout : 'LATER';

  useEffect(() => {
    let restored: unknown;
    try {
      const saved = window.localStorage.getItem(key);
      if (saved) {
        try {
          restored = JSON.parse(saved);
          if (restored && typeof restored === 'object' && !('options' in restored)) {
            restored = { ...restored, options: newWizardDraft('').options };
          }
        } catch { /* Ignore incompatible stored data. */ }
      }
      setStorageUnavailable(false);
    } catch {
      setStorageUnavailable(true);
    }
    const url = new URL(window.location.href);
    const galleryTheme = url.searchParams.get('theme') === initialTheme ? initialTheme : undefined;
    const galleryMode = url.searchParams.get('mode') === initialMode ? initialMode : undefined;
    const base = isWizardDraft(restored)
      ? { ...restored, cardTheme: galleryTheme ?? restored.cardTheme }
      : newWizardDraft(window.crypto.randomUUID(), galleryTheme);
    const ready = galleryMode ? { ...base, displayMode: galleryMode } : base;
    if (galleryTheme || galleryMode) {
      try {
        window.localStorage.setItem(key, JSON.stringify(ready));
        url.searchParams.delete('theme');
        url.searchParams.delete('mode');
        window.history.replaceState(null, '', url);
      } catch {
        setStorageUnavailable(true);
      }
    }
    setEditor({ key, initialTheme, initialMode, draft: ready });
    setError('');
  }, [key, initialTheme, initialMode]);

  useEffect(() => {
    if (!draft || saving.current) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      setStorageUnavailable(true);
    }
  }, [key, draft]);

  const step = draft?.step;
  useEffect(() => {
    if (error) {
      errorMessage.current?.focus();
      focusHeading.current = false;
    } else if (focusHeading.current) {
      heading.current?.focus();
      focusHeading.current = false;
    }
  }, [step, error]);

  function update<Field extends keyof WizardDraft>(field: Field, value: WizardDraft[Field]) {
    setEditor((current) => current && { ...current, draft: { ...current.draft, [field]: value } });
    setError('');
  }

  function moveTo(next: WizardDraft['step']) {
    focusHeading.current = true;
    update('step', next);
  }

  async function continueWizard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || saving.current) return;
    setError('');

    const designError = draftStepError(draft, 0);
    const optionsError = draft.step > 0 ? draftStepError(draft, 1) : undefined;
    if (designError || optionsError) {
      update('step', designError ? 0 : 1);
      setError(designError ?? optionsError ?? '');
      return;
    }
    if (draft.step !== 2) {
      moveTo(draft.step === 0 ? 1 : 2);
      return;
    }
    if (!quote) return;

    saving.current = true;
    setBusy(true);
    try {
      const result = await saveWizardDraft(accountId, draft, selectedCheckout, quote);
      if (result.ok) {
        try {
          if (window.localStorage.getItem(key) === JSON.stringify(draft)) window.localStorage.removeItem(key);
        } catch { /* The account draft has already been saved. */ }
        router.replace(`/dashboard/manage/${encodeURIComponent(result.slug)}`);
        return;
      }
      setError(result.message);
      router.refresh();
    } catch {
      setError('ذخیرهٔ پیش‌نویس تأیید نشد. دوباره تلاش کنید.');
    }
    saving.current = false;
    setBusy(false);
  }

  if (!draft) return <p className="wizard-loading" role="status">در حال آماده‌سازی فرم ساخت کارت…</p>;
  const displayMode = draft.displayMode ?? 'CARD';

  return (
    <div className="creation-wizard">
      <ol className="wizard-progress" aria-label="مراحل ساخت کارت">
        {wizardSteps.map((label, index) => (
          <li key={label} aria-current={index === draft.step ? 'step' : undefined}>
            <span className="wizard-progress-number" aria-hidden="true">{stepNumbers[index]}</span>
            {label}
          </li>
        ))}
      </ol>
      <div className="wizard-columns">
        <form className="wizard-form" onSubmit={continueWizard} noValidate aria-labelledby="wizard-step-title">
          <h2 id="wizard-step-title" tabIndex={-1} ref={heading}>{wizardSteps[draft.step]}</h2>
          {draft.step === 0 && (
            <div className="wizard-fields">
              <label>
                عنوان کارت
                <input dir="auto" required value={draft.title} onChange={(event) => update('title', event.target.value)} maxLength={120} />
              </label>
              <label>
                نام گیرنده <span>(اختیاری)</span>
                <input dir="auto" value={draft.beneficiaryName} onChange={(event) => update('beneficiaryName', event.target.value)} maxLength={100} />
              </label>
              <label>
                مناسبت
                <select required value={draft.occasion} onChange={(event) => update('occasion', event.target.value)}>
                  <option value="" disabled>انتخاب مناسبت</option>
                  {Object.entries(occasionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <fieldset>
                <legend>طرح کارت</legend>
                <div className="wizard-theme-options">
                  {cardThemes.map(([value, label]) => (
                    <label className="wizard-choice" key={value}>
                      <input type="radio" name="cardTheme" value={value} checked={draft.cardTheme === value}
                        onChange={() => update('cardTheme', value)} />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label>
                توضیحات کارت <span>(اختیاری)</span>
                <textarea dir="auto" rows={3} value={draft.description} onChange={(event) => update('description', event.target.value)} maxLength={2000} />
              </label>
            </div>
          )}
          {draft.step === 1 && (
            <>
            <fieldset className="wizard-visibility">
              <legend>سطح دسترسی پس از انتشار</legend>
              {visibilityOptions.map(([value, label, description]) => (
                <label className="wizard-choice" key={value}>
                  <input type="radio" name="visibility" value={value} checked={draft.visibility === value}
                    onChange={() => update('visibility', value)} />
                  <div><strong>{label}</strong><small>{description}</small></div>
                </label>
              ))}
            </fieldset>
            <OptionsForm value={draft.options} change={options => update('options', options)} quotes={quotes} />
            </>
          )}
          {draft.step === 2 && (
            <>
              <dl className="wizard-summary">
                <div><dt>عنوان</dt><dd>{draft.title.trim()}</dd></div>
                {draft.description.trim() && <div><dt>توضیحات</dt><dd dir="auto">{draft.description.trim()}</dd></div>}
                {draft.beneficiaryName.trim() && <div><dt>گیرنده</dt><dd>{draft.beneficiaryName.trim()}</dd></div>}
                <div><dt>مناسبت</dt><dd>{occasionLabels[draft.occasion]}</dd></div>
                <div><dt>طرح</dt><dd>{cardThemes.find(([value]) => value === draft.cardTheme)?.[1]}</dd></div>
                <div><dt>حالت نمایش</dt><dd>{displayMode === 'BOARD' ? 'برد پیام‌ها' : 'کارت'}</dd></div>
                <div><dt>دسترسی پس از انتشار</dt><dd>{visibilityOptions.find(([value]) => value === draft.visibility)?.[1]}</dd></div>
                <div><dt>پلن</dt><dd>{draft.options.plan === 'CLASSIC' ? 'کلاسیک' : 'پریمیوم'}</dd></div>
                <div><dt>دریافت کمک مالی</dt><dd>{draft.options.financialEnabled ? 'فعال' : 'غیرفعال'}</dd></div>
                {draft.options.financialEnabled && <>
                  <div><dt>مشارکت مالی مهمانان</dt><dd>{draft.options.guestContributionsEnabled ? 'فعال' : 'غیرفعال'}</dd></div>
                  <div><dt>هدف مالی</dt><dd>{draft.options.goalAmount
                    ? formatGiftAmount(draft.options.goalAmount, draft.options.currency)
                    : `بدون هدف · ${draft.options.currency}`}</dd></div>
                  <div><dt>نمایش کمک‌ها</dt><dd>{draft.options.showTotal ? 'مجموع قابل مشاهده' : 'مجموع پنهان'}، {draft.options.showAmounts ? 'مبلغ‌ها قابل مشاهده' : 'مبلغ‌ها پنهان'}</dd></div>
                </>}
                <div><dt>مشارکت مهمانان</dt><dd>{draft.options.guestMessagesEnabled ? 'پیام مهمان فعال' : 'پیام مهمان غیرفعال'}، {draft.options.anonymousEnabled ? 'ارسال ناشناس مجاز' : 'ارسال ناشناس غیرفعال'}، {draft.options.privateMessagesEnabled ? 'پیام خصوصی مجاز' : 'پیام خصوصی غیرفعال'}</dd></div>
              </dl>
              <section className="wizard-total" aria-label="هزینهٔ نهایی">
                <span>هزینهٔ نهایی</span>
                <strong>{quote ? (paid ? formatCreationAmount(quote.amount, quote.currency) : 'رایگان') : 'در دسترس نیست'}</strong>
              </section>
              {!quote && <p role="status">قیمت این پلن در دسترس نیست. پلن را تغییر دهید یا صفحه را دوباره باز کنید.</p>}
              {paid && <fieldset className="wizard-visibility" disabled={busy}>
                <legend>زمان پرداخت</legend>
                <label className="wizard-choice">
                  <input type="radio" name="checkout" checked={selectedCheckout === 'NOW'} disabled={!quote.testCheckout} onChange={() => setCheckout('NOW')} />
                  <div><strong>پرداخت فوری آزمایشی</strong><small>{quote.testCheckout ? 'در محیط آزمایشی هیچ وجهی برداشت نمی‌شود.' : 'پرداخت فوری فعلاً در دسترس نیست.'}</small></div>
                </label>
                <label className="wizard-choice">
                  <input type="radio" name="checkout" checked={selectedCheckout === 'LATER'} onChange={() => setCheckout('LATER')} />
                  <div><strong>پرداخت در آینده</strong><small>کارت ذخیره می‌شود و وضعیت پرداخت در صفحهٔ مدیریت دیده می‌شود.</small></div>
                </label>
              </fieldset>}
              <p className="wizard-note">کارت در داشبورد به‌صورت پیش‌نویس ذخیره می‌شود. انتشار را از همان‌جا انجام دهید.</p>
            </>
          )}
          {error && <p className="wizard-error" ref={errorMessage} tabIndex={-1} role="alert">{error}</p>}
          <div className="wizard-actions">
            {draft.step !== 0 && <button className="wizard-back" type="button" disabled={busy}
              onClick={() => moveTo(draft.step === 2 ? 1 : 0)}>مرحلهٔ قبل</button>}
            <button className="wizard-primary" type="submit" disabled={busy || (draft.step === 2 && !quote)}>
              {busy ? 'در حال ذخیره…' : draft.step !== 2 ? 'ادامه' : !paid ? 'ایجاد کارت' : selectedCheckout === 'NOW' ? 'ایجاد و پرداخت آزمایشی' : 'ایجاد و پرداخت در آینده'}
              {draft.step !== 2 && <ArrowIcon />}
            </button>
          </div>
          <p className="wizard-note" role="status">
            {storageUnavailable
              ? 'ذخیرهٔ خودکار روی این دستگاه در دسترس نیست. برای نگه داشتن کارت، آن را در داشبورد ذخیره کنید.'
              : 'تا پیش از ذخیره در داشبورد، تغییرات فقط روی همین دستگاه نگه داشته می‌شوند.'}
          </p>
        </form>
        <aside className="wizard-preview" aria-labelledby="wizard-preview-title">
          <h2 id="wizard-preview-title">پیش‌نمایش طرح</h2>
          <div className="wizard-preview-formats" role="group" aria-label="حالت نمایش طرح">
            <button type="button" disabled={busy} aria-pressed={displayMode === 'CARD'} onClick={() => update('displayMode', 'CARD')}>کارت</button>
            <button type="button" disabled={busy} aria-pressed={displayMode === 'BOARD'} onClick={() => update('displayMode', 'BOARD')}>برد پیام‌ها</button>
          </div>
          <CelebrationCard mode={displayMode === 'BOARD' ? 'board' : 'cover'} theme={draft.cardTheme} title={draft.title.trim() || 'عنوان کارت شما'}
            beneficiary={draft.beneficiaryName.trim()} description={draft.description.trim()} />
        </aside>
      </div>
    </div>
  );
}
