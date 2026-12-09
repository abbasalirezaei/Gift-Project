'use server';

import { translator } from '../account/language';
import { browserLanguage, interfaceLanguage } from '../interface-language';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { draftStepError, isWizardDraft, type WizardDraft } from './draft';
import type { CreationQuote } from './quote';

type SaveResult = { ok: true; slug: string } | { ok: false; message: string };

export async function saveWizardDraft(accountId: string, draft: WizardDraft, checkout: 'NOW' | 'LATER',
  quote: CreationQuote): Promise<SaveResult> {
  const headers = await sessionHeaders();
  const locale = headers ? await interfaceLanguage(headers) : await browserLanguage();
  const t = translator(locale);
  if (!isWizardDraft(draft) || draft.step !== 2 || (checkout !== 'NOW' && checkout !== 'LATER') ||
    quote?.code !== draft.options.plan || typeof quote.amount !== 'string' || typeof quote.currency !== 'string') {
    return { ok: false, message: t("اطلاعات پیش‌نویس معتبر نیست.", "The draft is invalid.") };
  }
  const validationError = draftStepError(draft, 0, locale) ?? draftStepError(draft, 1, locale);
  if (validationError) return { ok: false, message: validationError };

  if (!headers) return { ok: false, message: t("برای ذخیره در حساب، دوباره وارد شوید.", "Sign in again to save to your account.") };
  const { requestId, title, description, beneficiaryName, occasion, cardTheme, visibility, displayMode } = draft;
  const response = await giftApi('owner/celebrations', {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({
      accountId, requestId, title, description, beneficiaryName, occasion, cardTheme, visibility, displayMode, coverFont: draft.coverFont,
      templateSlug: draft.templateSlug,
      options: draft.options, checkout, quotedAmount: quote?.amount, quotedCurrency: quote?.currency,
    }),
  }).catch(() => null);
  if (response?.status === 401) return { ok: false, message: t("برای ذخیره در حساب، دوباره وارد شوید.", "Sign in again to save to your account.") };
  if (response?.status === 403) return { ok: false, message: t("حساب فعال تغییر کرده است. برای ذخیره، به حساب قبلی برگردید.", "Your active account changed. Switch back to the original account to save.") };
  if (locale === 'fa-IR' && (response?.status === 409 || response?.status === 400)) {
    const failure = await response.json().catch(() => null);
    if (typeof failure?.message === 'string') return { ok: false, message: failure.message };
  }
  if (response?.ok) {
    const saved = await response.json().catch(() => null);
    if (typeof saved?.slug === 'string') return { ok: true, slug: saved.slug };
  }
  return { ok: false, message: t("ذخیره تأیید نشد. می‌توانید دوباره تلاش کنید.", "Could not confirm your draft was saved. Try again.") };
}
