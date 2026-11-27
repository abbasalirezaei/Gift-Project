// Shared by the creation API and the browser draft editor; keep this module dependency-free.
export const currencies = ['IRR', 'USD', 'EUR'] as const;
export const optionFlags = [
  'financialEnabled', 'guestContributionsEnabled', 'showTotal', 'showAmounts',
  'anonymousEnabled', 'guestMessagesEnabled', 'privateMessagesEnabled',
] as const;
export type CreationOptions = Record<typeof optionFlags[number], boolean> & {
  currency: typeof currencies[number]; goalAmount: string; plan: 'CLASSIC' | 'PREMIUM';
};
export const defaultOptions: CreationOptions = {
  financialEnabled: false, currency: 'IRR', goalAmount: '', plan: 'CLASSIC',
  guestContributionsEnabled: true, showTotal: true, showAmounts: true,
  anonymousEnabled: true, guestMessagesEnabled: true, privateMessagesEnabled: true,
};

export function validOptions(input: unknown): input is CreationOptions {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const options = input as Partial<CreationOptions>;
  return optionFlags.every(key => typeof options[key] === 'boolean') &&
    currencies.some(currency => currency === options.currency) &&
    (options.plan === 'CLASSIC' || options.plan === 'PREMIUM') &&
    typeof options.goalAmount === 'string' &&
    (options.goalAmount === '' || (options.financialEnabled === true && /^[1-9]\d{0,17}$/.test(options.goalAmount)));
}

export function optionSettings(options: CreationOptions) {
  const { financialEnabled, guestContributionsEnabled, showTotal, showAmounts, anonymousEnabled,
    guestMessagesEnabled, privateMessagesEnabled } = options;
  return { financialEnabled, guestContributionsEnabled, showTotal, showAmounts, anonymousEnabled,
    guestMessagesEnabled, privateMessagesEnabled };
}
