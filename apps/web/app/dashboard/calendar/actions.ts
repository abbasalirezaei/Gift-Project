'use server';

import { redirect } from 'next/navigation';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { translator } from '../../account/language';
import { reminderInstant, tehranDate } from './month';

type Operation = { kind: 'create'; requestId: string } | { kind: 'edit'; id: string; version: string; giftId: string }
  | { kind: 'cancel'; id: string; version: string };

export async function saveReminder(operation: Operation, month: string, locale: string, _previous: string, form: FormData) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const t = translator(locale);
  const cancelling = operation.kind === 'cancel';
  if (cancelling && form.get('confirmed') !== 'on') {
    return t('لغو یادآوری را تأیید کنید.', 'Confirm that you want to cancel the reminder.');
  }
  const instant = cancelling ? null : reminderInstant(form.get('date'), form.get('time'));
  if (!cancelling && (!instant || +instant <= Date.now())) {
    return t('تاریخ و ساعت معتبری در آینده انتخاب کنید.', 'Choose a valid date and time in the future.');
  }
  const email = String(form.get('recipientEmail') ?? '').trim();
  const message = String(form.get('recipientMessage') ?? '').trim();
  const attachedCelebrationId = String(form.get('attachedCelebrationId') ?? '');
  if (!cancelling && Boolean(email) !== Boolean(message)) {
    return t('برای ارسال پیام، هم ایمیل گیرنده و هم متن پیام را وارد کنید.', 'Enter both the recipient email and the message.');
  }
  if (!cancelling && attachedCelebrationId && (!email || !message)) {
    return t('برای پیوست کارت یا برد، ایمیل گیرنده و متن پیام را وارد کنید.', 'Enter the recipient email and message to attach a card or board.');
  }
  const fields = cancelling ? {} : {
    recipientName: form.get('name'), occasion: form.get('occasion'), remindAt: instant?.toISOString(),
    recipientEmail: email, recipientMessage: message, attachedCelebrationId,
    annual: form.get('annual') === 'on',
  };
  const alerts = [];
  if (instant && form.get('enableAlerts') === 'on') {
    const days = form.getAll('alertDays');
    const times = form.getAll('alertTime');
    const channels = form.getAll('alertChannel');
    const seen = new Set<number>();
    for (const [index, rawDays] of days.entries()) {
      const offset = Number(rawDays);
      const channel = channels[index];
      const date = new Date(Date.parse(tehranDate(instant) + 'T12:00:00Z') - offset * 86_400_000);
      const due = Number.isFinite(+date) ? reminderInstant(date.toISOString().slice(0, 10), times[index] || form.get('time')) : null;
      if (typeof rawDays !== 'string' || !/^\d{1,3}$/.test(rawDays) || offset > 365 || !due || due > instant
        || seen.has(+due) || (channel !== 'inApp' && channel !== 'email' && channel !== 'both') || days.length > 10) {
        return t('زمان‌ها و کانال‌های یادآوری را بررسی کنید. زمان‌ها باید متفاوت و حداکثر تا موعد مناسبت باشند.',
          'Check reminder times and channels. Each time must be distinct and no later than the occasion.');
      }
      seen.add(+due);
      alerts.push({ dueAt: due.toISOString(), inApp: channel !== 'email', email: channel !== 'inApp' });
    }
  }
  let gift;
  if (operation.kind !== 'cancel' && form.get('sendGift') === 'on') {
    const recipient = String(form.get('giftRecipient') ?? '').trim();
    const amount = String(form.get('giftAmount') ?? '').trim().replace(/[۰-۹٠-٩]/g,
      digit => String(digit.charCodeAt(0) - (digit >= '۰' ? 0x06f0 : 0x0660)));
    if (!recipient || !/^[1-9]\d{0,14}$/.test(amount)) return t('گیرنده و مبلغ معتبر هدیه را وارد کنید.', 'Enter a valid gift recipient and amount.');
    gift = { recipient, amount, requestId: operation.kind === 'create' ? operation.requestId : operation.giftId };
  }
  const options = cancelling ? {} : { alerts, gift };
  const body = operation.kind === 'create'
    ? { ...fields, ...options, requestId: operation.requestId }
    : { ...fields, ...options, action: operation.kind, version: operation.version };
  const path = operation.kind === 'create' ? 'reminders' : 'reminders/' + encodeURIComponent(operation.id);
  const response = await giftApi(path, {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 429) return t('تعداد درخواست‌ها زیاد است. بعداً دوباره تلاش کنید.', 'Too many requests. Try again later.');
  const failure = response?.status === 400 ? await response.json().catch(() => null) : null;
  if (failure?.code === 'ATTACHMENT_UNAVAILABLE') return t('این کارت یا برد قابل اشتراک نیست. پیوست را عوض یا حذف کنید.',
    'This card or board can no longer be shared. Change or remove the attachment.');
  if (failure?.code === 'INSUFFICIENT_BALANCE') return t('موجودی کیف پول برای هدیه کافی نیست.', 'Wallet balance is insufficient for the gift.');
  if (response?.status === 404 && gift) return t('حساب گیرنده پیدا نشد یا مناسبت دیگر قابل ویرایش نیست.', 'The recipient account was not found or the occasion can no longer be edited.');
  if (response?.status === 409 || response?.status === 404) {
    return t('یادآوری تغییر کرده یا دیگر در دسترس نیست. صفحه را تازه‌سازی کنید.', 'The reminder changed or is no longer available. Reload the page.');
  }
  if (!response?.ok) return t('ذخیره انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید.', 'Could not save. Check the details and try again.');
  const giftPending = gift && (await response.json().catch(() => null))?.giftPending === true;
  const query = new URLSearchParams({ date: instant ? tehranDate(instant) : month,
    reminder: cancelling ? 'cancelled' : giftPending ? 'gift-pending' : gift ? 'gift-sent' : 'saved' });
  redirect('/dashboard/calendar?' + query + '#agenda-heading');
}
