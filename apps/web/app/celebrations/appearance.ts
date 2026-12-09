import { templateArtwork } from './template-artwork';
import type { cardFonts } from '@gift/shared';

export type Appearance = {
  background: string;
  pattern?: 'none' | 'dots' | 'lines';
  upload: string | null;
  fit: 'cover' | 'contain' | 'fill';
  icon: string;
  title: string;
  recipient: string;
  sender: string;
  dedication?: string;
  font: keyof typeof cardFonts;
  color: string;
  size: number;
  position: 'top' | 'center' | 'bottom';
};

export const defaultAppearance: Appearance = {
  background: '', upload: null, fit: 'cover', icon: '', title: '', recipient: '', sender: '',
  font: 'sans', color: '#173c32', size: 30, position: 'center',
};

export function appearanceBackground(theme: string | undefined, kind: 'cover' | 'board', appearance?: Appearance) {
  const uploaded = appearance?.upload;
  const url = uploaded && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(uploaded)
    ? uploaded : templateArtwork(appearance?.background || theme, kind);
  const size = appearance?.fit === 'fill' ? '100% 100%' : (appearance?.fit ?? 'cover');
  const pattern = appearance?.pattern === 'dots'
    ? 'radial-gradient(circle, #41382c28 1px, transparent 1.5px)'
    : appearance?.pattern === 'lines' ? 'repeating-linear-gradient(135deg, #41382c16 0 1px, transparent 1px 12px)' : '';
  return {
    backgroundImage: pattern ? `${pattern}, url("${url}")` : `url("${url}")`,
    backgroundSize: pattern ? `18px 18px, ${size}` : size,
    backgroundRepeat: pattern ? 'repeat, no-repeat' : 'no-repeat',
  };
}
