import Link from 'next/link';
import { PublicFooter, PublicHeader } from '../homepage';
import { publicContent } from './content';
import './public.css';

export function PublicPage({ slug }: { slug: keyof typeof publicContent }) {
  const [title, description, sections, [actionLabel, actionHref]] = publicContent[slug];

  return (
    <div className="public-guide">
      <PublicHeader pathname={`/${slug}`} />
      <main className="public-guide-width public-guide-main">
        <h1>{title}</h1>
        <p className="public-guide-intro">{description}</p>
        <div className="public-guide-sections">
          {sections.map(([heading, body]) => slug === 'faq' ? (
            <details key={heading}><summary>{heading}</summary><p>{body}</p></details>
          ) : (
            <section key={heading}><h2>{heading}</h2><p>{body}</p></section>
          ))}
        </div>
        {slug === 'help' && <ul className="public-guide-resources">
          <li><Link href="/login">ورود به حساب</Link></li>
          <li><Link href="/how-it-works">مراحل ساخت و انتشار جشن</Link></li>
        </ul>}
        <Link className="public-guide-action" href={actionHref}>{actionLabel}<span aria-hidden="true">←</span></Link>
      </main>
      <PublicFooter />
    </div>
  );
}
