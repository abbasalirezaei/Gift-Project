import { cardFonts, cardStickers, defaultCardBackground, type CardLayer, type CardPage } from '@gift/shared';
import type { CSSProperties, ReactNode } from 'react';
import type { Celebration } from '../data';
import { cardImageUrl } from '../media/urls';
import { useRecipientMedia } from '../media/recipient-media';
import './card-page-presentation.css';

export function cardLayerStyle(item: CardLayer): CSSProperties {
  return {
    left: `${item.x}%`, top: `${item.y}%`, transform: `translate(-${item.x}%, -${item.y}%)`,
    ...(item.type === 'image' ? { inlineSize: `${item.width}%` } : {
      color: item.type === 'text' ? item.color : 'var(--coral)',
      fontFamily: item.type === 'text' ? cardFonts[item.font] : cardFonts.sans,
      fontSize: `clamp(0.625rem, ${item.size / 4.8}cqi, ${item.size}px)`,
    }),
  };
}

export function CardPagePresentation({ page, celebration, preview, cover }: {
  page: CardPage; celebration: Celebration; preview: boolean; cover?: ReactNode;
}) {
  const recipientMedia = useRecipientMedia();
  return <div className="card-document-canvas" style={{ backgroundColor: page.background ?? defaultCardBackground }}>
    {cover && page.background === null && <div className="card-document-cover">{cover}</div>}
    {page.layers.map(item => <div key={item.id} className="card-document-layer" style={cardLayerStyle(item)}>
      {item.type === 'image' ? <img src={recipientMedia ? recipientMedia + encodeURIComponent(item.assetId) : cardImageUrl(celebration.slug, item.assetId, preview)} alt="" referrerPolicy="no-referrer" />
        : <span dir="auto">{item.type === 'sticker' ? cardStickers[item.sticker] : item.text}</span>}
    </div>)}
  </div>;
}
