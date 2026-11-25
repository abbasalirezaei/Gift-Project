'use client';

import { useEffect, useRef, useState } from 'react';
import { cardThemes, CelebrationCard } from '../celebrations/card';

export function CardPicker({ selected, beneficiary }: { selected?: string; beneficiary?: string }) {
  const fieldset = useRef<HTMLFieldSetElement>(null);
  const [copy, setCopy] = useState({ title: '', description: '', beneficiary: beneficiary ?? '' });

  useEffect(() => {
    const form = fieldset.current?.form;
    if (!form) return;
    const update = () => {
      const data = new FormData(form);
      setCopy({
        title: String(data.get('title') ?? '').trim(),
        description: String(data.get('description') ?? '').trim(),
        beneficiary: String(data.get('beneficiaryName') ?? beneficiary ?? '').trim(),
      });
    };
    update();
    form.addEventListener('input', update);
    return () => form.removeEventListener('input', update);
  }, [beneficiary, selected]);

  return (
    <fieldset className="card-picker" ref={fieldset}>
      <legend>طرح کارت جشن</legend>
      <div className="card-picker-options">
        {cardThemes.map(([id, name]) => (
          <div className="card-picker-option" key={id}>
            <label className="card-picker-label"><input type="radio" name="cardTheme" value={id} defaultChecked={id === (selected ?? 'TAZHIB')} /> {name}</label>
            <div aria-hidden="true">
              <CelebrationCard {...copy} title={copy.title || 'عنوان جشن شما'} theme={id} />
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
