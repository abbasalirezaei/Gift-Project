'use client';

import { useEffect, useState, useTransition } from 'react';
import { MAX_BOARD_POSTS, type BoardDocument, type BoardPost } from '@gift/shared';
import { BoardPresentation } from '../../../../celebrations/board-presentation';
import styles from './board-editor.module.css';

export type BoardRecord = { version: number; document: BoardDocument };
export type BoardSaveResult = ({ status: 'saved' } & BoardRecord) | { status: 'conflict' } | { status: 'error'; message: string };

export function BoardEditor({ initial, title, description, readOnly, saveAction }: {
  initial: BoardRecord;
  title: string;
  description: string | null;
  readOnly: boolean;
  saveAction: (document: BoardDocument, version: number) => Promise<BoardSaveResult>;
}) {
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
        setResult({ status: 'error', message: 'ذخیرهٔ برد انجام نشد. دوباره تلاش کنید.' });
      }
    });
  }

  return <div className={styles.workspace}>
    <section className={styles.preview} aria-labelledby="board-preview-title">
      <h2 id="board-preview-title">نمای زنده</h2>
      <BoardPresentation document={document} title={title} description={description} preview />
    </section>
    <form className={styles.controls} onSubmit={event => { event.preventDefault(); save(); }}>
      <fieldset disabled={readOnly || pending}>
        <legend>طرح برد</legend>
        <div className={styles.appearance}>
          <label>چیدمان
            <select aria-label="چیدمان" value={document.layout} onChange={event => change({ ...document, layout: event.target.value as BoardDocument['layout'] })}>
              <option value="grid">شبکه‌ای</option>
              <option value="masonry">ستون‌های شناور</option>
            </select>
          </label>
          <label>تم
            <select aria-label="تم" value={document.theme} onChange={event => change({ ...document, theme: event.target.value as BoardDocument['theme'] })}>
              <option value="paper">کاغذی</option>
              <option value="lavender">یاسی</option>
              <option value="mint">نعنایی</option>
            </select>
          </label>
        </div>
        <label>عنوان سربرگ
          <input value={document.header.title} maxLength={120} dir="auto" placeholder={title}
            onChange={event => change({ ...document, header: { ...document.header, title: event.target.value } })} />
        </label>
        <label>توضیحات سربرگ
          <textarea value={document.header.description} maxLength={240} dir="auto" rows={2}
            onChange={event => change({ ...document, header: { ...document.header, description: event.target.value } })} />
        </label>
      </fieldset>
      <fieldset disabled={readOnly || pending}>
        <legend>نوشته‌های برد</legend>
        <button type="button" className={styles.secondary} disabled={atLimit} onClick={() => addPost(document.posts.length)}>افزودن نوشته</button>
        {atLimit && <p className={styles.note}>برد به سقف {MAX_BOARD_POSTS.toLocaleString('fa-IR')} نوشته رسیده است.</p>}
        {document.posts.map((post, index) => <fieldset className={styles.post} key={post.id}>
          <legend>نوشتهٔ {(index + 1).toLocaleString('fa-IR')}</legend>
          {post.hidden && <p className={styles.note}>این نوشته پنهان است.</p>}
          <label>عنوان نوشته
            <input maxLength={120} value={post.title} dir="auto" onChange={event => updatePost(post.id, { title: event.target.value })} />
          </label>
          <label>متن نوشته
            <textarea maxLength={1000} value={post.text} dir="auto" rows={3}
              onChange={event => updatePost(post.id, { text: event.target.value })} />
          </label>
          <div className={styles.postActions}>
            <button type="button" onClick={() => updatePost(post.id, { pinned: !post.pinned })}>{post.pinned ? 'برداشتن سنجاق' : 'سنجاق کردن'}</button>
            <button type="button" onClick={() => updatePost(post.id, { hidden: !post.hidden })}>{post.hidden ? 'نمایش دوباره' : 'پنهان کردن'}</button>
            <button type="button" disabled={atLimit} onClick={() => addPost(index + 1, post)}>تکثیر</button>
            <button type="button" disabled={index === 0} onClick={() => movePost(index, -1)}>بالاتر</button>
            <button type="button" disabled={index === document.posts.length - 1} onClick={() => movePost(index, 1)}>پایین‌تر</button>
            <button type="button" className={styles.delete} onClick={() => setPosts(document.posts.filter(item => item.id !== post.id))}>حذف</button>
          </div>
        </fieldset>)}
      </fieldset>
      <div className={styles.save}>
        <button type="submit" disabled={readOnly || pending || !dirty || result?.status === 'conflict'}>ذخیرهٔ برد</button>
        <p role="status" className={styles.note}>
          {readOnly ? 'جشن بسته شده است.'
            : pending ? 'در حال ذخیره…'
              : result?.status === 'saved' ? 'برد ذخیره شد.'
                : result?.status === 'error' ? result.message
                  : result?.status !== 'conflict' && dirty ? 'تغییرات ذخیره نشده است.' : null}
        </p>
        {result?.status === 'conflict' && <div role="alert" className={styles.conflict}>
          <strong>نسخهٔ برد تغییر کرده است.</strong>
          <p>ویرایش‌های شما در این صفحه باقی مانده‌اند. آخرین نسخه را در زبانه‌ای تازه باز کنید و تغییرات را با آن بررسی کنید.</p>
          <a className="text-link" href={window.location.pathname} target="_blank" rel="noopener noreferrer">باز کردن آخرین نسخه</a>
        </div>}
      </div>
    </form>
  </div>;
}
