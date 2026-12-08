'use server';

import { translator } from '../../../account/language';
import { browserLanguage } from '../../../interface-language';


import { redirect } from 'next/navigation';
import { giftApi } from '../../../data';
import { participationLogin } from '../../../participation-return';
import { giftPaths, giftQuery, giftSession } from './participant-data';

async function submit(path: string, endpoint: string, method: 'POST' | 'PATCH' | 'DELETE', body?: object) {
  const headers = await giftSession(path);
  const response = await giftApi(endpoint, {
    headers: body ? { ...headers, 'content-type': 'application/json' } : headers,
    method,
    body: body && JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 401) redirect(participationLogin(path));
  return response;
}

export async function saveSuggestion(slug: string, after: string | undefined, id: string | null, requestId: string | null, _previous: string, form: FormData) {
  const locale = await browserLanguage();
  const t = translator(locale);
  const { path, endpoint } = giftPaths(slug, 'gift/suggest');
  const title = form.get('title');
  const description = form.get('description');
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 120 ||
      typeof description !== 'string' || description.trim().length > 1500) {
    return t("عنوان و توضیحات پیشنهاد را بررسی کنید.", "Check the suggestion title and details.");
  }
  const resource = `${endpoint}/suggestions${id ? `/${encodeURIComponent(id)}` : ''}`;
  const response = await submit(path, resource, id ? 'PATCH' : 'POST', { title, description, ...(requestId ? { requestId } : {}) });
  if (response?.ok) redirect(`${path}${giftQuery(id ? after : undefined, id ? 'updated' : 'created')}`);
  if (response?.status === 404 && id) return t("ویرایش این پیشنهاد دیگر امکان‌پذیر نیست.", "This suggestion can no longer be edited.");
  if (response?.status === 409) return t("این پیشنهاد قبلاً ثبت شده است. فهرست را دوباره باز کنید.", "This suggestion was already submitted. Reload the list.");
  return t("پیشنهاد ذخیره نشد. دوباره تلاش کنید.", "Could not save your suggestion. Try again.");
}

export async function removeSuggestion(slug: string, after: string | undefined, id: string, _previous: string) {
  const locale = await browserLanguage();
  const t = translator(locale);
  const { path, endpoint } = giftPaths(slug, 'gift/suggest');
  const response = await submit(path, `${endpoint}/suggestions/${encodeURIComponent(id)}`, 'DELETE');
  if (response?.ok) redirect(`${path}${giftQuery(after, 'removed')}`);
  return response?.status === 404 ? t("حذف این پیشنهاد دیگر امکان‌پذیر نیست.", "This suggestion can no longer be removed.") : t("پیشنهاد حذف نشد. دوباره تلاش کنید.", "Could not remove the suggestion. Try again.");
}

export async function submitVote(slug: string, after: string | undefined, cancel: boolean, _previous: string, form: FormData) {
  const locale = await browserLanguage();
  const t = translator(locale);
  const { path, endpoint } = giftPaths(slug, 'vote');
  const suggestionId = form.get('suggestionId');
  if (!cancel && typeof suggestionId !== 'string') return t("یک پیشنهاد را انتخاب کنید.", "Choose a suggestion.");
  const response = await submit(path, `${endpoint}/vote`, cancel ? 'DELETE' : 'POST', cancel ? undefined : { suggestionId });
  if (response?.ok) redirect(`${path}${giftQuery(after, cancel ? 'cancelled' : 'voted')}`);
  if (response?.status === 409) {
    const data: { message?: unknown } | null = await response.json().catch(() => null);
    if (locale === 'fa-IR' && typeof data?.message === 'string') return data.message;
    return t("وضعیت رأی‌گیری تغییر کرده است. صفحه را دوباره بارگیری کنید.", "Voting status changed. Reload the page.");
  }
  if (response?.status === 404) return t("این گزینه دیگر در دسترس نیست.", "This option is no longer available.");
  return t("تغییر رأی انجام نشد. دوباره تلاش کنید.", "Could not update your vote. Try again.");
}
