'use client';

import { translator } from '../../../../account/language';
import { useEffect, useState, useTransition } from 'react';
import { designAssets, MAX_BOARD_POSTS, type BoardDocument, type BoardPost } from '@gift/shared';
import { BoardPresentation } from '../../../../celebrations/board-presentation';
import styles from './board-editor.module.css';

export type BoardRecord = { version: number; document: BoardDocument };
export type BoardSaveResult = ({ status: 'saved' } & BoardRecord) | { status: 'conflict' } | { status: 'error'; message: string };

import type { AvailableDesignAssets } from '../../asset-availability';

export function BoardEditor({ initial, title, description, readOnly, saveAction, locale, availableAssets }: {
  initial: BoardRecord;
  title: string;
  description: string | null;
  readOnly: boolean;
  locale: string;
  availableAssets: AvailableDesignAssets;
  saveAction: (document: BoardDocument, version: number) => Promise<BoardSaveResult>;
}) {
  const t = translator(locale);
  const [saved, setSaved] = useState(initial);
  const [document, setDocument] = useState(initial.document);
  const [result, setResult] = useState<BoardSaveResult | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = JSON.stringify(saved.document) !== JSON.stringify(document);
  const atLimit = document.posts.length >= MAX_BOARD_POSTS;

  useEffect(() => {
    if (!dirty) return;
    function guard(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [dirty]);

  function change(updated: BoardDocument) {
    setDocument(updated);
    setResult(current => current?.status === 'conflict' ? current : null);
  }

  function setPosts(posts: BoardPost[]) {
    change({ ...document, posts });
  }

  function updatePost(id: string, patch: Partial<BoardPost>) {
    setPosts(document.posts.map(post => post.id === id ? { ...post, ...patch } : post));
  }

  function movePost(index: number, direction: -1 | 1) {
    const neighbor = index + direction;
    const posts = [...document.posts];
    [posts[index], posts[neighbor]] = [posts[neighbor], posts[index]];
    setPosts(posts);
  }

  function addPost(index: number, source?: BoardPost) {
    const post = { title: '', text: '', hidden: false, ...source, id: crypto.randomUUID(), pinned: false };
    const posts = [...document.posts];
    posts.splice(index, 0, post);
    setPosts(posts);
  }

  function save() {
    if (readOnly || pending || !dirty || result?.status === 'conflict') return;
    startTransition(async () => {
      try {
        const response = await saveAction(document, saved.version);
        if (response.status === 'saved') {
          setSaved(response);
          setDocument(response.document);
        }
        setResult(response);
      } catch {
        setResult({ status: 'error', message: t("ذخیرهٔ برد انجام نشد. دوباره تلاش کنید.", "Could not save the board. Try again.") });
      }
    });
  }

  return <div className={styles.workspace}>
    <section className={styles.preview} aria-labelledby="board-preview-title">
      <h2 id="board-preview-title"> {t("نمای زنده", "Live preview")} </h2>
      <a className="studio-jump" href="#board-studio-controls">{t('تنظیمات برد', 'Board settings')}</a>
      <BoardPresentation document={document} title={title} description={description} preview locale={locale} />
    </section>
    <form className={styles.controls} id="board-studio-controls" tabIndex={-1} aria-busy={pending}
      onSubmit={event => { event.preventDefault(); save(); }}>
      <fieldset disabled={readOnly || pending}>
        <legend> {t("طرح برد", "Board design")} </legend>
        <div className={styles.appearance}>
          <label> {t("چیدمان", "Layout")} <select aria-label={t("چیدمان", "Layout")} value={document.layout} onChange={event => change({ ...document, layout: event.target.value as BoardDocument['layout'] })}>
              <option value="grid"> {t("شبکه‌ای", "Grid")} </option>
              <option value="masonry"> {t("ستون‌های شناور", "Masonry")} </option>
            </select>
          </label>
          <label> {t("تم", "Theme")} <select aria-label={t("تم", "Theme")} value={document.theme} onChange={event => change({ ...document, theme: event.target.value as BoardDocument['theme'] })}>
              {designAssets.theme.filter(theme => theme.id === document.theme || (availableAssets.theme?.some(asset => asset.id === theme.id) ?? true))
                .map(theme => <option key={theme.id} value={theme.id}>
                {t(theme.label, { paper: 'Paper', lavender: 'Lavender', mint: 'Mint' }[theme.id])}
              </option>)}
            </select>
          </label>
        </div>
        <label> {t("عنوان سربرگ", "Header title")} <input value={document.header.title} maxLength={120} dir="auto" placeholder={title}
            onChange={event => change({ ...document, header: { ...document.header, title: event.target.value } })} />
        </label>
        <label> {t("توضیحات سربرگ", "Header description")} <textarea value={document.header.description} maxLength={240} dir="auto" rows={2}
            onChange={event => change({ ...document, header: { ...document.header, description: event.target.value } })} />
        </label>
      </fieldset>
      <fieldset disabled={readOnly || pending}>
        <legend> {t("نوشته‌های برد", "Board posts")} </legend>
        <button type="button" className={styles.secondary} disabled={atLimit} onClick={() => addPost(document.posts.length)}> {t("افزودن نوشته", "Add post")} </button>
        {atLimit && <p className={styles.note}>{t(`برد به سقف ${MAX_BOARD_POSTS.toLocaleString(locale)} نوشته رسیده است.`, `This board has reached the limit of ${MAX_BOARD_POSTS.toLocaleString(locale)} posts.`)}</p>}
        {document.posts.map((post, index) => <fieldset className={styles.post} key={post.id}>
          <legend>{t('نوشتهٔ', 'Post')} {(index + 1).toLocaleString(locale)}</legend>
          {post.hidden && <p className={styles.note}> {t("این نوشته پنهان است.", "This post is hidden.")} </p>}
          <label> {t("عنوان نوشته", "Post title")} <input maxLength={120} value={post.title} dir="auto" onChange={event => updatePost(post.id, { title: event.target.value })} />
          </label>
          <label> {t("متن نوشته", "Post text")} <textarea maxLength={1000} value={post.text} dir="auto" rows={3}
              onChange={event => updatePost(post.id, { text: event.target.value })} />
          </label>
          <div className={styles.postActions}>
            <button type="button" onClick={() => updatePost(post.id, { pinned: !post.pinned })}>{post.pinned ? t("برداشتن سنجاق", "Unpin") : t("سنجاق کردن", "Pin")}</button>
            <button type="button" onClick={() => updatePost(post.id, { hidden: !post.hidden })}>{post.hidden ? t("نمایش دوباره", "Restore") : t("پنهان کردن", "Hide")}</button>
            <button type="button" disabled={atLimit} onClick={() => addPost(index + 1, post)}> {t("تکثیر", "Duplicate")} </button>
            <button type="button" disabled={index === 0} onClick={() => movePost(index, -1)}> {t("بالاتر", "Move up")} </button>
            <button type="button" disabled={index === document.posts.length - 1} onClick={() => movePost(index, 1)}> {t("پایین‌تر", "Move down")} </button>
            <button type="button" className={styles.delete} onClick={() => setPosts(document.posts.filter(item => item.id !== post.id))}> {t("حذف", "Delete")} </button>
          </div>
        </fieldset>)}
      </fieldset>
      <div className={styles.save}>
        <button type="submit" disabled={readOnly || pending || !dirty || result?.status === 'conflict'}> {t("ذخیرهٔ برد", "Save board")} </button>
        <p role="status" className={styles.note}>
          {readOnly ? t("جشن بسته شده است.", "This celebration is closed.")
            : pending ? t("در حال ذخیره…", "Saving…")
              : result?.status === 'saved' ? t("برد ذخیره شد.", "Board saved.")
                : result?.status === 'error' ? result.message
                  : result?.status !== 'conflict' && dirty ? t("تغییرات ذخیره نشده است.", "Unsaved changes.") : null}
        </p>
        {result?.status === 'conflict' && <div role="alert" className={styles.conflict}>
          <strong> {t("نسخهٔ برد تغییر کرده است.", "A newer version of the board is available.")} </strong>
          <p> {t("ویرایش‌های شما در این صفحه باقی مانده‌اند. آخرین نسخه را در زبانه‌ای تازه باز کنید و تغییرات را با آن بررسی کنید.", "Your edits are still on this page. Open the latest version in a new tab to compare your changes.")} </p>
          <a className="text-link" href={window.location.pathname} target="_blank" rel="noopener noreferrer"> {t("باز کردن آخرین نسخه", "Open latest version")} </a>
        </div>}
      </div>
    </form>
  </div>;
}
