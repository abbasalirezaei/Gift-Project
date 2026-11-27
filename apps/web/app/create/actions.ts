'use server';

import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { draftStepError, isWizardDraft, type WizardDraft } from './draft';
import type { CreationQuote } from './quote';

type SaveResult = { ok: true; slug: string } | { ok: false; message: string };

export async function saveWizardDraft(accountId: string, draft: WizardDraft, checkout: 'NOW' | 'LATER',
  quote: CreationQuote): Promise<SaveResult> {
  if (!isWizardDraft(draft) || draft.step !== 2 || (checkout !== 'NOW' && checkout !== 'LATER') ||
    quote?.code !== draft.options.plan || typeof quote.amount !== 'string' || typeof quote.currency !== 'string') {
    return { ok: false, message: 'اطلاعات پیش‌نویس معتبر نیست.' };
  }
  const validationError = draftStepError(draft, 0) ?? draftStepError(draft, 1);
  if (validationError) return { ok: false, message: validationError };

  const headers = await sessionHeaders();
  if (!headers) return { ok: false, message: 'برای ذخیره در حساب، دوباره وارد شوید.' };
  const { requestId, title, description, beneficiaryName, occasion, cardTheme, visibility, displayMode } = draft;
  const response = await giftApi('owner/celebrations', {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({
      accountId, requestId, title, description, beneficiaryName, occasion, cardTheme, visibility, displayMode,
      options: draft.options, checkout, quotedAmount: quote?.amount, quotedCurrency: quote?.currency,
    }),
  }).catch(() => null);
  if (response?.status === 401) return { ok: false, message: 'برای ذخیره در حساب، دوباره وارد شوید.' };
  if (response?.status === 403) return { ok: false, message: 'حساب فعال تغییر کرده است. برای ذخیره، به حساب قبلی برگردید.' };
  if (response?.status === 409 || response?.status === 400) {
    const failure = await response.json().catch(() => null);
    if (typeof failure?.message === 'string') return { ok: false, message: failure.message };
  }
  if (response?.ok) {
    const saved = await response.json().catch(() => null);
    if (typeof saved?.slug === 'string') return { ok: true, slug: saved.slug };
  }
  return { ok: false, message: 'ذخیره تأیید نشد. می‌توانید دوباره تلاش کنید.' };
}
