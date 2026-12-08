import { boardThemes } from './board-document';
import { cardStickers, defaultCardBackground } from './card-document';

export const stickerNames = { spark: 'درخشش', heart: 'قلب', flower: 'گل', star: 'ستاره' } satisfies Record<keyof typeof cardStickers, string>;
export const boardThemeNames = { paper: 'کاغذی', lavender: 'یاسی', mint: 'نعنایی' } satisfies Record<typeof boardThemes[number], string>;
const customFonts = {
  badr: { family: '"B Badr", Tahoma, sans-serif', label: 'بدر', englishLabel: 'B Badr' },
  davat: { family: '"B Davat", Tahoma, sans-serif', label: 'دوات', englishLabel: 'B Davat' },
  elham: { family: '"B Elham", Tahoma, sans-serif', label: 'الهام', englishLabel: 'B Elham' },
  farnaz: { family: '"B Farnaz", Tahoma, sans-serif', label: 'فرناز', englishLabel: 'B Farnaz' },
  ferdosi: { family: '"B Ferdosi", Tahoma, sans-serif', label: 'فردوسی', englishLabel: 'B Ferdosi' },
  homa: { family: '"B Homa", Tahoma, sans-serif', label: 'هما', englishLabel: 'B Homa' },
  kamran: { family: '"B Kamran", Tahoma, sans-serif', label: 'کامران', englishLabel: 'B Kamran' },
  koodak: { family: '"B Koodak", Tahoma, sans-serif', label: 'کودک', englishLabel: 'B Koodak' },
  lotus: { family: '"B Lotus", Tahoma, sans-serif', label: 'لوتوس', englishLabel: 'B Lotus' },
  mehr: { family: '"B Mehr", Tahoma, sans-serif', label: 'مهر', englishLabel: 'B Mehr' },
  mitra: { family: '"B Mitra", Tahoma, sans-serif', label: 'میترا', englishLabel: 'B Mitra' },
  nazanin: { family: '"B Nazanin", Tahoma, sans-serif', label: 'نازنین', englishLabel: 'B Nazanin' },
  roya: { family: '"B Roya", Tahoma, sans-serif', label: 'رویا', englishLabel: 'B Roya' },
  titr: { family: '"B Titr", Tahoma, sans-serif', label: 'تیتر', englishLabel: 'B Titr' },
  traffic: { family: '"B Traffic", Tahoma, sans-serif', label: 'ترافیک', englishLabel: 'B Traffic' },
  yekan: { family: '"B Yekan", Tahoma, sans-serif', label: 'یکان', englishLabel: 'B Yekan' },
  zar: { family: '"B Zar", Tahoma, sans-serif', label: 'زر', englishLabel: 'B Zar' },
  nastaliq: { family: '"Iran Nastaliq", Tahoma, sans-serif', label: 'ایران‌نستعلیق', englishLabel: 'Iran Nastaliq' },
  iran: { family: '"NPI Iran", Tahoma, sans-serif', label: 'ایران', englishLabel: 'NPI Iran' },
  naskh: { family: '"NPI Naskh", Tahoma, sans-serif', label: 'نسخ', englishLabel: 'NPI Naskh' },
} as const;

const customFontIds = Object.keys(customFonts) as (keyof typeof customFonts)[];
const customFamilies = Object.fromEntries(customFontIds.map(id => [id, customFonts[id].family])) as {
  [Id in keyof typeof customFonts]: typeof customFonts[Id]["family"];
};

export const cardFonts = {
  sans: "Tahoma, Arial, sans-serif",
  serif: 'Georgia, "Times New Roman", serif',
  ...customFamilies,
} as const;

export const messageFonts = { standard: "inherit", serif: "Georgia, serif", ...customFamilies } as const;

const customFontOptions = customFontIds.map(id => ({ id, ...customFonts[id] }));
export const messageFontOptions = [
  { id: "standard", label: "پیش‌فرض", englishLabel: "Default" },
  { id: "serif", label: "سریف", englishLabel: "Serif" },
  ...customFontOptions,
] as const;

export const designAssets = {
  sticker: (Object.keys(cardStickers) as (keyof typeof cardStickers)[]).map(id => ({
    id, label: stickerNames[id], glyph: cardStickers[id],
  })),
  background: [
    { id: 'cream', label: 'کرم', color: defaultCardBackground },
    { id: 'lavender', label: 'یاسی', color: '#eee8f9' },
    { id: 'mint', label: 'نعنایی', color: '#e2f2e8' },
  ],
  font: [
    { id: "sans", label: "بدون سریف", englishLabel: "Sans serif", family: cardFonts.sans },
    { id: "serif", label: "سریف", englishLabel: "Serif", family: cardFonts.serif },
    ...customFontOptions,
  ],
  theme: boardThemes.map(id => ({ id, label: boardThemeNames[id], displayMode: 'BOARD' as const })),
} as const;
