'use client';

import { translator } from '../account/language';
import { useInterfaceLanguage } from '../interface-language-context';

import { useState, useTransition } from 'react';
import { useRecipientMedia } from '../media/recipient-media';
import { Button } from '../components';
import styles from './receive.module.css';

export type MemoryPage = { items: { id: string }[]; nextCursor: string | null };

export function MemoryGallery({ initial, load }: { initial: MemoryPage | null; load: (cursor?: string) => Promise<MemoryPage | null> }) {
  const media = useRecipientMedia();
  const t = translator(useInterfaceLanguage());
  const [page, setPage] = useState(initial);
  const [error, setError] = useState(!initial);
  const [pending, startTransition] = useTransition();
  if (!media) return null;
  return <section aria-label={t("گالری خاطرات", "Memory gallery")}>
    <h2> {t("گالری خاطرات", "Memory gallery")} </h2>
    {!page?.items.length && page && <p> {t("هنوز تصویری در گالری نیست.", "There are no photos yet.")} </p>}
    {page?.items.length ? <ul className={styles.memories}>{page.items.map(({ id }) =>
      <li key={id}><img src={media + encodeURIComponent(id)} alt={t("تصویر خاطرهٔ جشن", "Celebration memory")} loading="lazy" referrerPolicy="no-referrer" /></li>
    )}</ul> : null}
    {error && <p role="alert"> {t("بارگیری تصاویر انجام نشد.", "Could not load photos.")} </p>}
    {(!page || page.nextCursor) && <Button disabled={pending} onClick={() => startTransition(async () => {
      const next = await load(page?.nextCursor ?? undefined).catch(() => null);
      setError(!next);
      if (next) setPage({ ...next, items: [...(page?.items ?? []), ...next.items] });
    })}>{pending ? t("در حال بارگیری…", "Loading…") : error ? t("تلاش دوباره", "Try again") : t("تصاویر بیشتر", "More photos")}</Button>}
  </section>;
}
