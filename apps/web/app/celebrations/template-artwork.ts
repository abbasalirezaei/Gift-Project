import { selectedCardTheme } from '../template-selection';

const artwork = {
  TAZHIB: 'orbit',
  HAFT_RANG: 'fold',
  GOL_MORGH: 'bloom',
} as const;

export function templateArtwork(theme: unknown, kind: 'cover' | 'board', thumbnail = false) {
  const key = selectedCardTheme(theme) ?? 'TAZHIB';
  if (key === 'HELLO_BABY') return `/minimal/hello-baby-${kind}.svg`;
  return `/minimal/${artwork[key]}-${kind}${thumbnail ? '-thumb.webp' : '.png'}`;
}
