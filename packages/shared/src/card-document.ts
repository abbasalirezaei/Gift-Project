export const cardFonts = {
  sans: 'Tahoma, Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
} as const;

export const defaultCardBackground = '#fffaf1';

type LayerPosition = {
  id: string;
  x: number;
  y: number;
};

export type CardTextLayer = LayerPosition & {
  type: 'text';
  text: string;
  color: string;
  font: keyof typeof cardFonts;
  size: number;
};

export const cardStickers = { spark: '✦', heart: '♥', flower: '❀', star: '★' } as const;
export type CardStickerLayer = LayerPosition & { type: 'sticker'; sticker: keyof typeof cardStickers; size: number };
export type CardImageLayer = LayerPosition & { type: 'image'; assetId: string; width: number };
export type CardLayer = CardTextLayer | CardStickerLayer | CardImageLayer;

export type CardPage = { id: string; background: string | null; layers: CardLayer[] };
export type CardDocument = { schemaVersion: 1; pages: CardPage[] };

export const MAX_CARD_PAGES = 12;
export const MAX_CARD_LAYERS = 24;
