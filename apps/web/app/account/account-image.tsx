'use client';

import { useState } from 'react';
import { translator } from './language';

export function AccountImage({ src, alt, locale, avatar = false }: {
  src: string; alt: string; locale: string; avatar?: boolean;
}) {
  const [failedSource, setFailedSource] = useState('');
  const t = translator(locale);
  return <div className={avatar ? 'account-image account-image-avatar' : 'account-image'}>
    {failedSource === src ? <p>{t('پیش‌نمایش تصویر در دسترس نیست.', 'Image preview is unavailable.')}</p> :
      <img src={src} alt={alt} loading={avatar ? 'eager' : 'lazy'} referrerPolicy="no-referrer" onError={() => setFailedSource(src)} />}
  </div>;
}
