'use client';

import type { ReactNode } from 'react';
import { useRef } from 'react';

export function HomeMenu({ children }: { children: ReactNode }) {
  const summary = useRef<HTMLElement>(null);

  return (
    <details
      className="home-menu"
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('a[href^="#"]')) {
          const destination = event.target.closest('a')?.getAttribute('href')?.slice(1);
          const section = destination && document.getElementById(destination);
          event.currentTarget.open = false;
          if (section) {
            section.setAttribute('tabindex', '-1');
            section.focus({ preventScroll: true });
          }
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.currentTarget.open = false;
          summary.current?.focus();
        }
      }}
    >
      <summary ref={summary}>منو</summary>
      {children}
    </details>
  );
}
