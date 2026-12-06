export type CreationQuote = {
  code: 'CLASSIC' | 'PREMIUM';
  amount: string;
  currency: string;
  testCheckout: boolean;
};

export function formatCreationAmount(amount: string, currency: string) {
  return new Intl.NumberFormat('fa-IR', { style: 'currency', currency }).format(BigInt(amount));
}

export function formatGiftAmount(amount: string, currency: string) {
  const units: Record<string, string> = { IRR: 'ریال', USD: 'سنت آمریکا', EUR: 'سنت یورو' };
  return `${new Intl.NumberFormat('fa-IR').format(BigInt(amount))} ${units[currency] ?? currency}`;
}
