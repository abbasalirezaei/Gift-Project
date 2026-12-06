import Link from 'next/link';
import { Brand } from '../components';
import { cardThemes, CelebrationCard } from '../celebrations/card';
import { publicContent } from './content';
import './public.css';

export function PublicPage({ slug }: { slug: keyof typeof publicContent }) {
  const [title, description, sections, [actionLabel, actionHref]] = publicContent[slug];

  return (
    <div className="public-guide">
      <header className="public-guide-header">
        <nav className="public-guide-width" aria-label="ناوبری اصلی">
          <Link href="/" aria-label="هم‌هدیه، صفحهٔ اصلی"><Brand /></Link>
          <div className="public-guide-links">
            <Link href="/cards">طرح‌های کارت</Link>
            <Link href="/help">راهنما</Link>
            <Link href="/login">ورود</Link>
          </div>
        </nav>
      </header>
      <main className="public-guide-width public-guide-main">
        <h1>{title}</h1>
        <p className="public-guide-intro">{description}</p>
        {slug === 'cards' ? (
          <div className="public-guide-grid">
            {cardThemes.map(([theme, name]) => <CelebrationCard key={theme} theme={theme} title={name} />)}
          </div>
        ) : (
          <div className="public-guide-sections">
            {sections.map(([heading, body]) => slug === 'faq' ? (
              <details key={heading}><summary>{heading}</summary><p>{body}</p></details>
            ) : (
              <section key={heading}><h2>{heading}</h2><p>{body}</p></section>
            ))}
          </div>
        )}
        {slug === 'help' && <ul className="public-guide-resources">
          <li><Link href="/login">ورود به حساب</Link></li>
          <li><Link href="/how-it-works">مراحل ساخت و انتشار جشن</Link></li>
        </ul>}
        <Link className="public-guide-action" href={actionHref}>{actionLabel}<span aria-hidden="true">←</span></Link>
      </main>
      <footer className="public-guide-footer">
        <nav className="public-guide-width public-guide-links" aria-label="پیوندهای پایین صفحه">
          <Link href="/about">دربارهٔ ما</Link>
          <Link href="/contact">تماس</Link>
          <Link href="/privacy">حریم خصوصی</Link>
          <Link href="/terms">شرایط استفاده</Link>
        </nav>
      </footer>
    </div>
  );
}
