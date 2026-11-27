import { templateArtwork } from './template-artwork';

export type Appearance = {
  background: string;
  upload: string | null;
  fit: 'cover' | 'contain' | 'fill';
  icon: string;
  title: string;
  recipient: string;
  sender: string;
  font: 'sans' | 'serif';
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
  return {
    backgroundImage: `url("${url}")`,
    backgroundSize: appearance?.fit === 'fill' ? '100% 100%' : (appearance?.fit ?? 'cover'),
  };
}
