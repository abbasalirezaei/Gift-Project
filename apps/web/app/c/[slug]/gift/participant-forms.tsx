'use client';

import { translator } from '../../../account/language';
import { useInterfaceLanguage } from '../../../interface-language-context';

import { useActionState, useState } from 'react';
import { TextInput } from '../../../ui';
import type { GiftOption } from './participant-data';
import styles from './participant.module.css';

type GiftAction = (previous: string, form: FormData) => Promise<string>;

export function SuggestionForm({ action, suggestion }: { action: GiftAction; suggestion?: GiftOption }) {
  const t = translator(useInterfaceLanguage());
  const [error, dispatch, pending] = useActionState(action, '');
  const [title, setTitle] = useState(suggestion?.title ?? '');
  const [description, setDescription] = useState(suggestion?.description ?? '');
  return <form className={styles.form} action={dispatch} aria-busy={pending}>
    <TextInput name="title" label={t("عنوان پیشنهاد", "Suggestion title")} dir="auto" required maxLength={120} value={title} onChange={event => setTitle(event.target.value)} />
    <label className={styles.field}> {t("توضیحات پیشنهاد", "Suggestion details")} <textarea className="ds-input" name="description" rows={3} dir="auto" maxLength={1500}
        value={description} onChange={event => setDescription(event.target.value)} />
    </label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="button button-primary" disabled={pending}>
      {pending ? t("در حال ذخیره…", "Saving…") : suggestion ? t("ذخیرهٔ تغییرات", "Save changes") : t("ثبت پیشنهاد", "Save suggestion")}
    </button>
  </form>;
}

export function GiftActionButton({ action, label, secondary = false }: { action: GiftAction; label: string; secondary?: boolean }) {
  const t = translator(useInterfaceLanguage());
  const [error, dispatch, pending] = useActionState(action, '');
  return <form className={styles.form} action={dispatch} aria-busy={pending}>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className={secondary ? 'button button-secondary' : 'button button-primary'} disabled={pending}>
      {pending ? t("در حال انجام…", "Working…") : label}
    </button>
  </form>;
}

export function Ballot({ action, items }: { action: GiftAction; items: GiftOption[] }) {
  const t = translator(useInterfaceLanguage());
  const [error, dispatch, pending] = useActionState(action, '');
  const [choice, setChoice] = useState('');
  return <form className={styles.form} action={dispatch} aria-busy={pending}>
    <fieldset className={styles.ballot}>
      <legend> {t("یک پیشنهاد را انتخاب کنید", "Choose a suggestion")} </legend>
      {items.map(item => <label className={styles.option} key={item.id}>
        <input type="radio" name="suggestionId" value={item.id} required aria-labelledby={`choice-${item.id}`}
          checked={choice === item.id} onChange={() => setChoice(item.id)} />
        <span>
          <strong id={`choice-${item.id}`} dir="auto">{item.title}</strong>
          {item.description && <span className={styles.description} dir="auto">{item.description}</span>}
        </span>
      </label>)}
    </fieldset>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="button button-primary" disabled={pending}>{pending ? t("در حال ثبت…", "Saving…") : t("ثبت رأی", "Cast vote")}</button>
  </form>;
}
