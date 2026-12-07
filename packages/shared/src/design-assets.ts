import { boardThemes } from './board-document';
import { cardFonts, cardStickers, defaultCardBackground } from './card-document';

export const stickerNames = { spark: 'درخشش', heart: 'قلب', flower: 'گل', star: 'ستاره' } satisfies Record<keyof typeof cardStickers, string>;
export const boardThemeNames = { paper: 'کاغذی', lavender: 'یاسی', mint: 'نعنایی' } satisfies Record<typeof boardThemes[number], string>;
const fontNames = { sans: 'بدون سریف', serif: 'سریف' } satisfies Record<keyof typeof cardFonts, string>;

export const designAssets = {
  sticker: (Object.keys(cardStickers) as (keyof typeof cardStickers)[]).map(id => ({
    id, label: stickerNames[id], glyph: cardStickers[id],
  })),
  background: [
    { id: 'cream', label: 'کرم', color: defaultCardBackground },
    { id: 'lavender', label: 'یاسی', color: '#eee8f9' },
    { id: 'mint', label: 'نعنایی', color: '#e2f2e8' },
  ],
  font: (Object.keys(cardFonts) as (keyof typeof cardFonts)[]).map(id => ({
    id, label: fontNames[id], family: cardFonts[id],
  })),
  theme: boardThemes.map(id => ({ id, label: boardThemeNames[id], displayMode: 'BOARD' as const })),
} as const;
