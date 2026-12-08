import { formatGiftAmount } from '../../../create/quote';

export function paymentAmount(amount: string, currency: string, locale: string) {
  if (locale !== 'en-US') return formatGiftAmount(amount, currency);
  const unit = currency === 'USD' || currency === 'EUR' ? `${currency} cents` : currency;
  return `${new Intl.NumberFormat(locale).format(BigInt(amount))} ${unit}`;
}
