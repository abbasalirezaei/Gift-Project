import type { BoardDocument } from '@gift/shared';
import { translator } from '../account/language';
import styles from './board-presentation.module.css';

export function BoardPresentation({ document, title, description, preview = false, locale = 'fa-IR' }: {
  document: BoardDocument;
  title: string;
  description?: string | null;
  preview?: boolean;
  locale?: string;
}) {
  const t = translator(locale);
  const visible = document.posts.filter(post => !post.hidden);
  const posts = [...visible.filter(post => post.pinned), ...visible.filter(post => !post.pinned)];
  const boardDescription = document.header.description.trim() || description;
  const Heading = preview ? 'h3' : 'h2';

  return <section className={styles.board} data-theme={document.theme} dir={locale === 'en-US' ? 'ltr' : 'rtl'}
    aria-label={preview ? t('پیش‌نمایش برد', 'Board preview') : t('نوشته‌های برد', 'Board posts')}>
    <header className={styles.header}>
      <Heading dir="auto">{document.header.title.trim() || title}</Heading>
      {boardDescription && <p dir="auto">{boardDescription}</p>}
    </header>
    {posts.length > 0
      ? <ul className={styles.posts} data-layout={document.layout}>
        {posts.map(post => <li key={post.id} className={styles.post} data-pinned={post.pinned}>
          {post.pinned && <span className={styles.pin}>{t('سنجاق‌شده', 'Pinned')}</span>}
          {post.title && <strong dir="auto">{post.title}</strong>}
          {post.text && <p dir="auto">{post.text}</p>}
        </li>)}
      </ul>
      : <p className={styles.empty}>{t('هنوز نوشته‌ای برای نمایش روی برد وجود ندارد.', 'There are no board posts yet.')}</p>}
  </section>;
}
