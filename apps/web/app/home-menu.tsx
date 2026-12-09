'use client';

import type { ReactNode } from 'react';
import { useId, useRef, useState } from 'react';

export function HomeMenu({ children, label }: { children: ReactNode; label: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useId();

  return (
    <div
      className="home-menu"
      onClick={(event) => {
        const href = event.target instanceof Element ? event.target.closest('a')?.getAttribute('href') : null;
        if (href) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button ref={trigger} type="button" className="home-menu-trigger" aria-expanded={open} aria-controls={panel}
        onClick={() => setOpen(current => !current)}>{label}</button>
      <div id={panel} className="home-menu-panel" hidden={!open}>{children}</div>
    </div>
  );
}
