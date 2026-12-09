import { translator } from '../account/language';
import { occasionLabels } from '../components';
import { selectedCardTheme, selectedTemplateSlug } from '../template-selection';
import { cardFonts, creationOptionsSchema, defaultOptions, type CreationOptions } from '@gift/shared';

const validOptions = creationOptionsSchema.is;

export const wizardVisibilityLabels = {
  PRIVATE: 'خصوصی، فقط در داشبورد',
  UNLISTED: 'فقط با پیوند جشن',
  PUBLIC: 'عمومی، قابل نمایش در صفحهٔ اصلی',
} as const;

export type WizardDraft = {
  requestId: string;
  title: string;
  description: string;
  beneficiaryName: string;
  occasion: string;
  cardTheme: string;
  templateSlug?: string;
  coverFont?: keyof typeof cardFonts;
  displayMode?: 'CARD' | 'BOARD';
  visibility: keyof typeof wizardVisibilityLabels;
  step: 0 | 1 | 2;
  options: CreationOptions;
};

export function newWizardDraft(requestId: string, initialTheme?: string): WizardDraft {
  return {
    requestId, title: '', description: '', beneficiaryName: '', occasion: '', options: { ...defaultOptions },
    cardTheme: selectedCardTheme(initialTheme) ?? 'TAZHIB', visibility: 'PRIVATE', step: 0,
  };
}

export function isWizardDraft(value: unknown): value is WizardDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Partial<WizardDraft>;
  return (
    typeof draft.requestId === 'string' && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(draft.requestId) &&
    typeof draft.title === 'string' && draft.title.length <= 120 &&
    typeof draft.description === 'string' && draft.description.length <= 2000 &&
    typeof draft.beneficiaryName === 'string' && draft.beneficiaryName.length <= 100 &&
    typeof draft.occasion === 'string' && (draft.occasion === '' || Object.hasOwn(occasionLabels, draft.occasion)) &&
    !!selectedCardTheme(draft.cardTheme) &&
    (draft.templateSlug === undefined || !!selectedTemplateSlug(draft.templateSlug)) &&
    (draft.coverFont === undefined || (typeof draft.coverFont === 'string' && Object.hasOwn(cardFonts, draft.coverFont))) &&
    validOptions(draft.options) &&
    (draft.displayMode === undefined || draft.displayMode === 'CARD' || draft.displayMode === 'BOARD') &&
    typeof draft.visibility === 'string' && Object.hasOwn(wizardVisibilityLabels, draft.visibility) &&
    (draft.step === 0 || draft.step === 1 || draft.step === 2)
  );
}

export function draftStepError(draft: WizardDraft, step: WizardDraft['step'], locale = 'fa-IR') {
  const t = translator(locale);
  if (step === 1 && draft.options !== undefined && !validOptions(draft.options)) return t("تنظیمات و مبلغ هدف را بررسی کنید.", "Check your settings and contribution goal.");
  if (step === 0) {
    if (!draft.title.trim()) return t("عنوان کارت را وارد کنید.", "Enter a card title.");
    if (!Object.hasOwn(occasionLabels, draft.occasion)) return t("یک مناسبت انتخاب کنید.", "Choose an occasion.");
  }
  if (step === 1 && !Object.hasOwn(wizardVisibilityLabels, draft.visibility)) {
    return t("سطح دسترسی کارت را انتخاب کنید.", "Choose who can see the card.");
  }
}
