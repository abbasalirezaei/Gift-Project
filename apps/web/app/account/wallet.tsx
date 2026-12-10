import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { translator } from './language';
import { giftApi } from '../data';
import { sessionHeaders } from '../session';
import { WalletTransferForm } from './wallet-transfer-form';

async function transfer(requestId: string, locale: string, _previous: string, form: FormData) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const t = translator(locale);
  if (form.get('confirmed') !== 'on') return t('انتقال را تأیید کنید.', 'Confirm the transfer.');
  const amount = String(form.get('amount') ?? '').trim().replace(/[۰-۹٠-٩]/g,
    digit => String(digit.charCodeAt(0) - (digit >= '۰' ? 0x06f0 : 0x0660)));
  if (!/^[1-9]\d{0,14}$/.test(amount)) return t('مبلغ را به تومان و به صورت عدد صحیح مثبت وارد کنید.', 'Enter a positive whole amount in toman.');
  const response = await giftApi('account/wallet/transfer', {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ requestId, amount, recipient: form.get('recipient') }),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 404) return t('حساب گیرنده پیدا نشد. ایمیل یا شماره را بررسی کنید.', 'Recipient account not found. Check the email or phone number.');
  const failure = response?.status === 400 ? await response.json().catch(() => null) : null;
  if (failure?.code === 'INSUFFICIENT_BALANCE') return t('موجودی کیف پول کافی نیست.', 'Wallet balance is insufficient.');
  if (!response?.ok) return t('انتقال تأیید نشد. اطلاعات را بررسی کنید.', 'The transfer could not be confirmed. Check the details.');
  const pending = (await response.json().catch(() => null))?.pending === true;
  redirect(`/account?result=${pending ? 'wallet-pending' : 'wallet-sent'}#wallet`);
}

async function updateGift(id?: string) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi(id ? `account/wallet/pending/${encodeURIComponent(id)}/cancel` : 'account/wallet/claim',
    { headers, method: 'POST' }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  redirect(`/account?result=${response?.ok ? id ? 'wallet-refunded' : 'wallet-claimed' : 'wallet-error'}#wallet`);
}

type Wallet = {
  balanceToman: string;
  testCredit: boolean;
  items: { id: string; direction: 'sent' | 'received'; amountToman: string; createdAt: string }[];
  claimable?: boolean;
  reservations?: { requestId: string; email: string; amountToman: string; expiresAt: string; claimedAt: string | null; refundedAt: string | null }[];
};

export async function AccountWallet({ headers, locale, result }: { headers: HeadersInit; locale: string; result?: string }) {
  const t = translator(locale);
  const response = await giftApi('account/wallet', { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  const wallet = response?.ok ? await response.json() as Wallet : null;
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tehran' });
  const money = (amount: string) => `${number.format(BigInt(amount))} ${t('تومان', 'toman')}`;
  const requestId = randomUUID();
  return <section className="account-section" id="wallet" aria-labelledby="wallet-title">
    <h2 id="wallet-title">{t('کیف پول', 'Wallet')}</h2>
    {!wallet ? <p role="alert">{t('دریافت موجودی ممکن نشد.', 'Could not load your balance.')}</p> : <>
      <p>{t('موجودی', 'Balance')} <strong>{money(wallet.balanceToman)}</strong>{wallet.testCredit && <> · {t('آزمایشی', 'Test credit')}</>}</p>
      {result === 'wallet-sent' && <p role="status">{t('هدیه به کیف پول گیرنده واریز شد.', 'The gift was credited to the recipient’s wallet.')}</p>}
      {result === 'wallet-pending' && <p role="status">{t('هدیه رزرو شد و دعوت دریافت در صف ایمیل قرار گرفت.', 'The gift was reserved and the invitation queued.')}</p>}
      {result === 'wallet-refunded' && <p role="status">{t('هدیه لغو شد و مبلغ به کیف پولت برگشت.', 'The gift was cancelled and refunded.')}</p>}
      {result === 'wallet-claimed' && <p role="status">{t('موجودی کیف پول به‌روزرسانی شد.', 'Your wallet balance was updated.')}</p>}
      {result === 'wallet-error' && <p role="alert">{t('عملیات انجام نشد. وضعیت هدیه را بررسی کنید.', 'The request could not be completed. Check the gift status.')}</p>}
      {wallet.claimable && <form action={updateGift.bind(null, undefined)}>
        <button className="button button-primary">{t('دریافت هدیه‌های منتظر تأیید', 'Claim pending gifts')}</button>
      </form>}
      <details>
        <summary>{t('ارسال هدیه از کیف پول', 'Send a gift from your wallet')}</summary>
        <WalletTransferForm key={requestId} action={transfer.bind(null, requestId, locale)} locale={locale} />
      </details>
      {!!wallet.reservations?.length && <>
        <h3>{t('هدیه‌های دعوت‌شده', 'Gift invitations')}</h3>
        <ul>{wallet.reservations.map(item => <li key={item.requestId}>
          <p><bdi>{item.email}</bdi> · <bdi>{money(item.amountToman)}</bdi> · {item.claimedAt
            ? t('دریافت شد', 'Claimed') : item.refundedAt ? t('برگشت داده شد', 'Refunded') : t('در انتظار دریافت', 'Pending')}</p>
          {!item.claimedAt && !item.refundedAt && <>
            <p>{t('مهلت دریافت', 'Claim deadline')} <time dateTime={item.expiresAt}>{date.format(new Date(item.expiresAt))}</time></p>
            <form action={updateGift.bind(null, item.requestId)}>
              <button className="button button-secondary">{t('لغو و بازگشت مبلغ', 'Cancel and refund')}</button>
            </form>
          </>}
        </li>)}</ul>
      </>}
      <h3>{t('انتقال‌های اخیر', 'Recent transfers')}</h3>
      {wallet.items.length ? <ul>
        {wallet.items.map(item => <li key={item.id}>
          {item.direction === 'sent' ? t('ارسال', 'Sent') : t('دریافت', 'Received')} · <bdi>{money(item.amountToman)}</bdi>
          {' · '}<time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
        </li>)}
      </ul> : <p>{t('هنوز انتقالی ثبت نشده است.', 'No transfers yet.')}</p>}
    </>}
  </section>;
}
