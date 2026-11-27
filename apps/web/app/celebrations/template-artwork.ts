import { selectedCardTheme } from '../template-selection';

const artwork = {
  TAZHIB: 'tazhib',
  HAFT_RANG: 'haft-rang',
  GOL_MORGH: 'gol-morgh',
} as const;

export function templateArtwork(theme: unknown, kind: 'cover' | 'board') {
  const key = selectedCardTheme(theme) ?? 'TAZHIB';
  return `/illustrated/${artwork[key]}-${kind}.png`;
}
