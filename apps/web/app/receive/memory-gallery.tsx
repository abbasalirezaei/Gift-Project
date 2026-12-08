'use client';

import { useState, useTransition } from 'react';
import { useRecipientMedia } from '../media/recipient-media';
import { Button } from '../components';
import styles from './receive.module.css';

export type MemoryPage = { items: { id: string }[]; nextCursor: string | null };

export function MemoryGallery({ initial, load }: { initial: MemoryPage | null; load: (cursor?: string) => Promise<MemoryPage | null> }) {
  const media = useRecipientMedia();
  const [page, setPage] = useState(initial);
  const [error, setError] = useState(!initial);
  const [pending, startTransition] = useTransition();
  if (!media) return null;
  return <section aria-label="گالری خاطرات">
    <h2>گالری خاطرات</h2>
    {!page?.items.length && page && <p>هنوز تصویری در گالری نیست.</p>}
    {page?.items.length ? <ul className={styles.memories}>{page.items.map(({ id }) =>
      <li key={id}><img src={media + encodeURIComponent(id)} alt="تصویر خاطرهٔ جشن" loading="lazy" referrerPolicy="no-referrer" /></li>
    )}</ul> : null}
    {error && <p role="alert">بارگیری تصاویر انجام نشد.</p>}
    {(!page || page.nextCursor) && <Button disabled={pending} onClick={() => startTransition(async () => {
      const next = await load(page?.nextCursor ?? undefined).catch(() => null);
      setError(!next);
      if (next) setPage({ ...next, items: [...(page?.items ?? []), ...next.items] });
    })}>{pending ? 'در حال بارگیری…' : error ? 'تلاش دوباره' : 'تصاویر بیشتر'}</Button>}
  </section>;
}
