export type CardTextLayer = {
  id: string;
  type: 'text';
  text: string;
  x: number;
  y: number;
  color: string;
  font: 'sans' | 'serif';
  size: number;
};

export type CardPage = { id: string; background: string | null; layers: CardTextLayer[] };
export type CardDocument = { schemaVersion: 1; pages: CardPage[] };

export const MAX_CARD_PAGES = 12;
export const MAX_CARD_LAYERS = 24;
