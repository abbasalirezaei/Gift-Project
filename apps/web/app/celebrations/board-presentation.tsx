import type { BoardDocument } from '@gift/shared';
import styles from './board-presentation.module.css';

export function BoardPresentation({ document, title, description, preview = false }: {
  document: BoardDocument;
  title: string;
  description?: string | null;
  preview?: boolean;
}) {
  const visible = document.posts.filter(post => !post.hidden);
  const posts = [...visible.filter(post => post.pinned), ...visible.filter(post => !post.pinned)];
  const boardDescription = document.header.description.trim() || description;
  const Heading = preview ? 'h3' : 'h2';

  return <section className={styles.board} data-theme={document.theme} dir="rtl" aria-label={preview ? 'پیش‌نمایش برد' : 'نوشته‌های برد'}>
    <header className={styles.header}>
      <Heading dir="auto">{document.header.title.trim() || title}</Heading>
      {boardDescription && <p dir="auto">{boardDescription}</p>}
    </header>
    {posts.length > 0
      ? <ul className={styles.posts} data-layout={document.layout}>
        {posts.map(post => <li key={post.id} className={styles.post} data-pinned={post.pinned}>
          {post.pinned && <span className={styles.pin}>سنجاق‌شده</span>}
          {post.title && <strong dir="auto">{post.title}</strong>}
          {post.text && <p dir="auto">{post.text}</p>}
        </li>)}
      </ul>
      : <p className={styles.empty}>هنوز نوشته‌ای برای نمایش روی برد وجود ندارد.</p>}
  </section>;
}
