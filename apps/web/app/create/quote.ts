export type CreationQuote = {
  code: 'CLASSIC' | 'PREMIUM';
  amount: string;
  currency: string;
  testCheckout: boolean;
};

export function formatCreationAmount(amount: string, currency: string) {
  return new Intl.NumberFormat('fa-IR', { style: 'currency', currency }).format(BigInt(amount));
}
