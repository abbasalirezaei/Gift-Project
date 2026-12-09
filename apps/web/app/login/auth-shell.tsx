import type { ReactNode } from 'react';
import Link from 'next/link';
import { Brand } from '../components';
import './auth-shell.css';

export function AuthShell({ children, description, locale, title, preview }: {
  children: ReactNode;
  description?: string;
  locale: string;
  title: string;
  preview?: ReactNode;
}) {
  return <main className="auth-page auth-shell" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
    <div className="auth-shell-main">
      <header className="auth-shell-brand">
        <Link href="/" className="brand-link"><Brand /></Link>
      </header>
      <section className="auth-shell-content" aria-labelledby="auth-title">
        <div className="auth-shell-heading">
          <h1 id="auth-title">{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {children}
      </section>
    </div>
    <aside className="auth-shell-preview" aria-hidden="true">
      <div className="auth-shell-card" />
      {preview}
    </aside>
  </main>;
}
