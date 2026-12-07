export const currencies = ['IRR', 'USD', 'EUR'] as const;
export const optionFlags = [
  'financialEnabled', 'guestContributionsEnabled', 'showTotal', 'showAmounts',
  'anonymousEnabled', 'guestMessagesEnabled', 'privateMessagesEnabled',
] as const;

export type Currency = typeof currencies[number];
export type CreationOptions = Record<typeof optionFlags[number], boolean> & {
  currency: Currency;
  goalAmount: string;
  plan: 'CLASSIC' | 'PREMIUM';
};

export const defaultOptions: CreationOptions = {
  financialEnabled: false,
  currency: 'IRR',
  goalAmount: '',
  plan: 'CLASSIC',
  guestContributionsEnabled: true,
  showTotal: true,
  showAmounts: true,
  anonymousEnabled: true,
  guestMessagesEnabled: true,
  privateMessagesEnabled: true,
};

/** Runtime schema for the creation options contract shared by API and web. */
export const creationOptionsSchema = {
  is(input: unknown): input is CreationOptions {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
    const options = input as Partial<CreationOptions>;
    return optionFlags.every((key) => typeof options[key] === 'boolean') &&
      currencies.some((currency) => currency === options.currency) &&
      (options.plan === 'CLASSIC' || options.plan === 'PREMIUM') &&
      typeof options.goalAmount === 'string' &&
      (options.goalAmount === '' || (options.financialEnabled === true && /^[1-9]\d{0,17}$/.test(options.goalAmount)));
  },
  parse(input: unknown): CreationOptions {
    if (!this.is(input)) throw new TypeError('Invalid creation options');
    return input;
  },
} as const;

export function optionSettings(options: CreationOptions) {
  const {
    financialEnabled, guestContributionsEnabled, showTotal, showAmounts,
    anonymousEnabled, guestMessagesEnabled, privateMessagesEnabled,
  } = options;
  return {
    financialEnabled, guestContributionsEnabled, showTotal, showAmounts,
    anonymousEnabled, guestMessagesEnabled, privateMessagesEnabled,
  };
}
export const messageColors = { ink: '#29243b', plum: '#713d64', teal: '#176358' } as const;
export const messageFonts = { standard: 'inherit', serif: 'Georgia, serif' } as const;

export function messageStyle(color: unknown, font: unknown) {
  const validColor = typeof color === 'string' && Object.hasOwn(messageColors, color);
  const validFont = typeof font === 'string' && Object.hasOwn(messageFonts, font);
  if (!validColor || !validFont) return null;
  return { color: color as keyof typeof messageColors, font: font as keyof typeof messageFonts };
}
export * from './card-document';
export * from './board-document';
export * from './design-assets';
