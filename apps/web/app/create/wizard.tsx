'use client';

import { translator } from '../account/language';
import { useInterfaceLanguage } from '../interface-language-context';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cardThemes, englishCardThemes, CelebrationCard } from '../celebrations/card';
import { DesignViewer } from '../celebrations/design-viewer';
import { templateArtwork } from '../celebrations/template-artwork';
import { designAssets } from '@gift/shared';
import { defaultAppearance } from '../celebrations/appearance';
import { ArrowIcon, occasionLabels } from '../components';
import { saveWizardDraft } from './actions';
import { draftStepError, isWizardDraft, newWizardDraft, type WizardDraft } from './draft';
import './wizard.css';
import { OptionsForm } from './options-form';
import { formatCreationAmount, formatGiftAmount, type CreationQuote } from './quote';

function visibilityChoices(t: ReturnType<typeof translator>) {
  return [
  ['PRIVATE', t("خصوصی", "Private"), t("فقط از داشبورد خودتان قابل مشاهده است.", "Visible only from your dashboard.")],
  ['UNLISTED', t("فقط با پیوند", "Anyone with the link"), t("هرکس پیوند جشن را داشته باشد می‌تواند آن را باز کند.", "Anyone with the celebration link can open it.")],
  ['PUBLIC', t("عمومی", "Public"), t("پس از انتشار در فهرست جشن‌های عمومی دیده می‌شود.", "Listed among public celebrations after publication.")],
] as const;
}

type Editor = {
  key: string;
  initialTheme?: string;
  initialMode?: WizardDraft['displayMode'];
  draft: WizardDraft;
};

export function CreationWizard({ accountId, initialTheme, initialMode, initialTemplate, quotes }: {
  accountId: string; initialTheme?: string; initialMode?: WizardDraft['displayMode']; initialTemplate?: string; quotes: CreationQuote[];
}) {
  const locale = useInterfaceLanguage();
  const t = translator(locale);
  const visibilityOptions = visibilityChoices(t);
  const wizardSteps = [t("طراحی کارت", "Card design"), t("تنظیمات", "Settings"), t("مرور و ذخیره", "Review and save")];
  const number = new Intl.NumberFormat(locale);
  const occasions = locale === "en-US" ? { BIRTHDAY: "Birthday", WEDDING: "Wedding", ANNIVERSARY: "Anniversary", GRADUATION: "Graduation", OTHER: "Other" } : occasionLabels;
  const themes: Record<string, string> = locale === "en-US"
    ? englishCardThemes
    : Object.fromEntries(cardThemes);
  const router = useRouter();
  const key = `gift:creation-draft:v1:${accountId}`;
  const [editor, setEditor] = useState<Editor | null>(null);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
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
    const savedDraft = isWizardDraft(restored) ? restored : null;
    const base = savedDraft
      ? { ...savedDraft, cardTheme: galleryTheme ?? savedDraft.cardTheme }
      : newWizardDraft(window.crypto.randomUUID(), galleryTheme);
    const galleryDraft = galleryMode ? { ...base, displayMode: galleryMode } : base;
    const ready = galleryTheme || galleryMode
      ? { ...galleryDraft, templateSlug: galleryTheme ? initialTemplate : undefined }
      : galleryDraft;
    if (galleryTheme || galleryMode) {
      try {
        window.localStorage.setItem(key, JSON.stringify(ready));
        url.searchParams.delete('theme');
        url.searchParams.delete('mode');
        url.searchParams.delete('template');
        window.history.replaceState(null, '', url);
      } catch {
        setStorageUnavailable(true);
      }
    }
    setEditor({ key, initialTheme, initialMode, draft: ready });
    setRestoredDraft(savedDraft !== null);
    setError('');
  }, [key, initialTheme, initialMode, initialTemplate]);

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
    setEditor((current) => current && { ...current, draft: {
      ...current.draft, [field]: value,
      ...((field === 'cardTheme' || field === 'displayMode') && value !== current.draft[field] && { templateSlug: undefined }),
    } });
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

    const designError = draftStepError(draft, 0, locale);
    const optionsError = draft.step > 0 ? draftStepError(draft, 1, locale) : undefined;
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
      setError(t("ذخیرهٔ پیش‌نویس تأیید نشد. دوباره تلاش کنید.", "Could not confirm the draft was saved. Try again."));
    }
    saving.current = false;
    setBusy(false);
  }

  if (!draft) return <p className="wizard-loading" role="status">{t("در حال آماده‌سازی فرم ساخت کارت…", "Preparing the creation form…")}</p>;
  const displayMode = draft.displayMode ?? 'CARD';
  const coverFont = designAssets.font.find(option => option.id === draft.coverFont) ?? designAssets.font[0];

  return (
    <div className="creation-wizard">
      <ol className="wizard-progress" aria-label={t("مراحل ساخت کارت", "Card creation steps")}>
        {([0, 1, 2] as const).map(index => (
          <li key={index} aria-current={index === draft.step ? 'step' : undefined} data-completed={index < draft.step}>
            {index < draft.step ? <button type="button" disabled={busy} onClick={() => moveTo(index)}
              aria-label={`${wizardSteps[index]} · ${t('تکمیل‌شده', 'Completed')}`}>
              <span className="wizard-progress-number" aria-hidden="true">✓</span>
              {wizardSteps[index]}
            </button> : <>
              <span className="wizard-progress-number" aria-hidden="true">{number.format(index + 1)}</span>
              {wizardSteps[index]}
            </>}
          </li>
        ))}
      </ol>
      {restoredDraft && <p className="wizard-recovery" role="status">{t('پیش‌نویس این دستگاه بازیابی شد.', 'Your draft was restored from this device.')}</p>}
      <div className="wizard-columns">
        <form className="wizard-form" onSubmit={continueWizard} noValidate aria-labelledby="wizard-step-title" aria-busy={busy}>
          <div className="wizard-form-heading">
            <h2 id="wizard-step-title" tabIndex={-1} ref={heading}>{wizardSteps[draft.step]}</h2>
            <a className="wizard-preview-link" href="#wizard-preview-title">{t('دیدن پیش‌نمایش', 'View preview')}</a>
          </div>
          {draft.step === 0 && (
            <div className="wizard-fields">
              <label>
                {t("عنوان کارت", "Card title")}
                <input dir="auto" required value={draft.title} onChange={(event) => update('title', event.target.value)} maxLength={120} />
              </label>
              <label>
                {t("نام گیرنده", "Recipient name")} <span>{t("(اختیاری)", "(optional)")}</span>
                <input dir="auto" value={draft.beneficiaryName} onChange={(event) => update('beneficiaryName', event.target.value)} maxLength={100} />
              </label>
              <label>
                {t("مناسبت", "Occasion")}
                <select required value={draft.occasion} onChange={(event) => update('occasion', event.target.value)}>
                  <option value="" disabled>{t("انتخاب مناسبت", "Choose an occasion")}</option>
                  {Object.entries(occasions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <fieldset>
                <legend>{t("طرح کارت", "Card design")}</legend>
                <div className="wizard-theme-options">
                  {cardThemes.map(([value]) => (
                    <label className="wizard-choice" key={value}>
                      <input type="radio" name="cardTheme" value={value} checked={draft.cardTheme === value}
                        onChange={() => update('cardTheme', value)} />
                      <img src={templateArtwork(value, displayMode === 'BOARD' ? 'board' : 'cover', true)} alt="" />
                      <span>{themes[value]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label>
                {t('قلم متن روی کارت', 'Cover font')}
                <select value={coverFont.id} onChange={(event) => {
                  const font = designAssets.font.find(option => option.id === event.target.value);
                  update('coverFont', font?.id === 'sans' ? undefined : font?.id);
                }}>
                  {designAssets.font.map(option => <option key={option.id} value={option.id}>
                    {t(option.label, option.englishLabel)}
                  </option>)}
                </select>
                <span className="wizard-font-sample" style={coverFont.id !== 'sans' ? { fontFamily: coverFont.family } : undefined} dir="auto">
                  {draft.title.trim() || t('جشنت مبارک!', 'Time to celebrate!')}
                </span>
              </label>
              <label>
                {t("توضیحات کارت", "Card description")} <span>{t("(اختیاری)", "(optional)")}</span>
                <textarea dir="auto" rows={3} value={draft.description} onChange={(event) => update('description', event.target.value)} maxLength={2000} />
              </label>
            </div>
          )}
          {draft.step === 1 && (
            <>
            <fieldset className="wizard-visibility">
              <legend>{t("سطح دسترسی پس از انتشار", "Visibility after publication")}</legend>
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
              <div className="wizard-review-actions" aria-label={t('ویرایش جزئیات کارت', 'Edit card details')} role="group">
                <button type="button" className="button button-secondary" disabled={busy} onClick={() => moveTo(0)}>{t('ویرایش طرح', 'Edit design')}</button>
                <button type="button" className="button button-secondary" disabled={busy} onClick={() => moveTo(1)}>{t('ویرایش تنظیمات', 'Edit settings')}</button>
              </div>
              <dl className="wizard-summary">
                <div><dt>{t("عنوان", "Title")}</dt><dd>{draft.title.trim()}</dd></div>
                {draft.description.trim() && <div><dt>{t("توضیحات", "Description")}</dt><dd dir="auto">{draft.description.trim()}</dd></div>}
                {draft.beneficiaryName.trim() && <div><dt>{t("گیرنده", "Recipient")}</dt><dd>{draft.beneficiaryName.trim()}</dd></div>}
                <div><dt>{t("مناسبت", "Occasion")}</dt><dd>{occasions[draft.occasion]}</dd></div>
                <div><dt>{t("طرح", "Design")}</dt><dd>{themes[draft.cardTheme]}</dd></div>
                <div><dt>{t('قلم متن روی کارت', 'Cover font')}</dt><dd>{t(coverFont.label, coverFont.englishLabel)}</dd></div>
                <div><dt>{t("حالت نمایش", "Display mode")}</dt><dd>{displayMode === 'BOARD' ? t("برد پیام‌ها", "Message board") : t("کارت", "Card")}</dd></div>
                <div><dt>{t("دسترسی پس از انتشار", "Visibility after publication")}</dt><dd>{visibilityOptions.find(([value]) => value === draft.visibility)?.[1]}</dd></div>
                <div><dt>{t("پلن", "Plan")}</dt><dd>{draft.options.plan === 'CLASSIC' ? t("کلاسیک", "Classic") : t("پریمیوم", "Premium")}</dd></div>
                <div><dt>{t("دریافت کمک مالی", "Collect contributions")}</dt><dd>{draft.options.financialEnabled ? t("فعال", "Enabled") : t("غیرفعال", "Disabled")}</dd></div>
                {draft.options.financialEnabled && <>
                  <div><dt>{t("مشارکت مالی مهمانان", "Guest contributions")}</dt><dd>{draft.options.guestContributionsEnabled ? t("فعال", "Enabled") : t("غیرفعال", "Disabled")}</dd></div>
                  <div><dt>{t("هدف مالی", "Contribution goal")}</dt><dd>{draft.options.goalAmount
                    ? formatGiftAmount(draft.options.goalAmount, draft.options.currency, locale)
                    : `${t("بدون هدف", "No goal")} · ${draft.options.currency}`}</dd></div>
                  <div><dt>{t("نمایش کمک‌ها", "Contribution visibility")}</dt><dd>{draft.options.showTotal ? t("مجموع قابل مشاهده", "Total visible") : t("مجموع پنهان", "Total hidden")}{t("، ", ", ")}{draft.options.showAmounts ? t("مبلغ‌ها قابل مشاهده", "Amounts visible") : t("مبلغ‌ها پنهان", "Amounts hidden")}</dd></div>
                </>}
                <div><dt>{t("مشارکت مهمانان", "Guest participation")}</dt><dd>{draft.options.guestMessagesEnabled ? t("پیام مهمان فعال", "Guest messages enabled") : t("پیام مهمان غیرفعال", "Guest messages disabled")}{t("، ", ", ")}{draft.options.anonymousEnabled ? t("ارسال ناشناس مجاز", "Anonymous posts allowed") : t("ارسال ناشناس غیرفعال", "Anonymous posts disabled")}{t("، ", ", ")}{draft.options.privateMessagesEnabled ? t("پیام خصوصی مجاز", "Private messages allowed") : t("پیام خصوصی غیرفعال", "Private messages disabled")}</dd></div>
              </dl>
              <section className="wizard-total" aria-label={t("هزینهٔ نهایی", "Final price")}>
                <span>{t("هزینهٔ نهایی", "Final price")}</span>
                <strong>{quote ? (paid ? formatCreationAmount(quote.amount, quote.currency, locale) : t("رایگان", "Free")) : t("در دسترس نیست", "Unavailable")}</strong>
              </section>
              {!quote && <p role="status">{t("قیمت این پلن در دسترس نیست. پلن را تغییر دهید یا صفحه را دوباره باز کنید.", "Pricing for this plan is unavailable. Choose a different plan or reload the page.")}</p>}
              {paid && <fieldset className="wizard-visibility" disabled={busy}>
                <legend>{t("زمان پرداخت", "Payment timing")}</legend>
                <label className="wizard-choice">
                  <input type="radio" name="checkout" checked={selectedCheckout === 'NOW'} disabled={!quote.testCheckout} onChange={() => setCheckout('NOW')} />
                  <div><strong>{t("پرداخت فوری آزمایشی", "Pay now in test mode")}</strong><small>{quote.testCheckout ? t("در محیط آزمایشی هیچ وجهی برداشت نمی‌شود.", "Test payments do not charge you.") : t("پرداخت فوری فعلاً در دسترس نیست.", "Paying now is temporarily unavailable.")}</small></div>
                </label>
                <label className="wizard-choice">
                  <input type="radio" name="checkout" checked={selectedCheckout === 'LATER'} onChange={() => setCheckout('LATER')} />
                  <div><strong>{t("پرداخت در آینده", "Pay later")}</strong><small>{t("کارت ذخیره می‌شود و وضعیت پرداخت در صفحهٔ مدیریت دیده می‌شود.", "Your card will be saved. View payment status on its management page.")}</small></div>
                </label>
              </fieldset>}
              <p className="wizard-note">{t("کارت در داشبورد به‌صورت پیش‌نویس ذخیره می‌شود. انتشار را از همان‌جا انجام دهید.", "Your card will be saved as a draft. Publish it from the dashboard.")}</p>
            </>
          )}
          {error && <p className="wizard-error" ref={errorMessage} tabIndex={-1} role="alert">{error}</p>}
          <div className="wizard-actions">
            {draft.step !== 0 && <button className="wizard-back" type="button" disabled={busy}
              onClick={() => moveTo(draft.step === 2 ? 1 : 0)}>{t("مرحلهٔ قبل", "Previous step")}</button>}
            <button className="wizard-primary" type="submit" disabled={busy || (draft.step === 2 && !quote)}>
              {busy ? t("در حال ذخیره…", "Saving…") : draft.step !== 2 ? t("ادامه", "Continue") : !paid ? t("ایجاد کارت", "Create card") : selectedCheckout === 'NOW' ? t("ایجاد و پرداخت آزمایشی", "Create and submit test payment") : t("ایجاد و پرداخت در آینده", "Create and pay later")}
              {draft.step !== 2 && <ArrowIcon />}
            </button>
          </div>
          <p className="wizard-note" role="status">
            {storageUnavailable
              ? t("ذخیرهٔ خودکار روی این دستگاه در دسترس نیست. برای نگه داشتن کارت، آن را در داشبورد ذخیره کنید.", "Autosave is unavailable on this device. Save the card to your dashboard to keep it.")
              : t("تا پیش از ذخیره در داشبورد، تغییرات فقط روی همین دستگاه نگه داشته می‌شوند.", "Changes stay on this device until you save the card to your dashboard.")}
          </p>
        </form>
        <aside className="wizard-preview" aria-labelledby="wizard-preview-title">
          <h2 id="wizard-preview-title" tabIndex={-1}>{t("پیش‌نمایش طرح", "Design preview")}</h2>
          <div className="wizard-preview-formats" role="group" aria-label={t("حالت نمایش طرح", "Preview display mode")}>
            <button type="button" disabled={busy} aria-pressed={displayMode === 'CARD'} onClick={() => update('displayMode', 'CARD')}>{t("کارت", "Card")}</button>
            <button type="button" disabled={busy} aria-pressed={displayMode === 'BOARD'} onClick={() => update('displayMode', 'BOARD')}>{t("برد پیام‌ها", "Message board")}</button>
          </div>
          {displayMode === 'CARD' ? <DesignViewer compact bookPreview celebration={{
            slug: '', displayMode, cardTheme: draft.cardTheme, title: draft.title.trim() || t('عنوان کارت شما', 'Your card title'),
            description: draft.description.trim(), beneficiary: { displayName: draft.beneficiaryName.trim() },
            appearance: draft.coverFont ? { ...defaultAppearance, font: draft.coverFont } : undefined,
          }} /> : <CelebrationCard mode="board" theme={draft.cardTheme} title={draft.title.trim() || t("عنوان کارت شما", "Your card title")}
            appearance={draft.coverFont ? { ...defaultAppearance, font: draft.coverFont } : undefined}
            beneficiary={draft.beneficiaryName.trim()} description={draft.description.trim()} />}
        </aside>
      </div>
    </div>
  );
}
