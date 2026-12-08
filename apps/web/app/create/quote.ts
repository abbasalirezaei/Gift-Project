export type CreationQuote = {
  code: 'CLASSIC' | 'PREMIUM';
  amount: string;
  currency: string;
  testCheckout: boolean;
};

export function formatCreationAmount(amount: string, currency: string, locale = 'fa-IR') {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(BigInt(amount));
}

export function formatGiftAmount(amount: string, currency: string, locale = 'fa-IR') {
  const units: Record<string, string> = locale === 'en-US'
    ? { IRR: 'IRR', USD: 'US cents', EUR: 'euro cents' }
    : { IRR: 'ریال', USD: 'سنت آمریکا', EUR: 'سنت یورو' };
  return `${new Intl.NumberFormat(locale).format(BigInt(amount))} ${units[currency] ?? currency}`;
}
