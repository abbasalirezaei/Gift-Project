'use client';

import { useFormStatus } from 'react-dom';

export function SaveButton({ label = 'ذخیرهٔ پیش‌نویس' }: { label?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="button button-primary" type="submit" disabled={pending}>
      {pending ? 'در حال ذخیره…' : label}
    </button>
  );
}
