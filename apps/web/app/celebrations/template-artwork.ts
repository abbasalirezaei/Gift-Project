import { selectedCardTheme } from '../template-selection';

const artwork = {
  TAZHIB: 'birthday',
  HAFT_RANG: 'love',
  GOL_MORGH: 'cheers',
  HELLO_BABY: 'baby',
} as const;

export function templateArtwork(theme: unknown, kind: 'cover' | 'board', thumbnail = false) {
  const key = selectedCardTheme(theme) ?? 'TAZHIB';
  return `/card-photos/${artwork[key]}${kind === 'board' ? '-board' : ''}${thumbnail ? '-thumb' : ''}.webp`;
}
