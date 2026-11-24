'use client';

import { useFormStatus } from 'react-dom';

export function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button className="button button-primary" type="submit" disabled={pending}>
      {pending ? 'در حال ذخیره…' : 'ذخیرهٔ پیش‌نویس'}
    </button>
  );
}
