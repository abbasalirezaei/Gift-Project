import Link from 'next/link';
import { ArrowIcon, Brand } from './components';
import { HomeMenu } from './home-menu';
import './homepage.css';

const links = [
  ['#occasions', 'مناسبت‌ها'],
  ['#how', 'روند ساخت'],
  ['#cards', 'طرح‌ها'],
  ['#faq', 'پرسش‌ها'],
] as const;

export function HomeHeader({ accountHref, accountLabel }: { accountHref: string; accountLabel: string }) {
  return <header className="site-header home-header">
    <nav className="home-nav container" aria-label="ناوبری اصلی">
      <Link href="/" className="brand-link" aria-label="هم‌هدیه، صفحهٔ اصلی"><Brand /></Link>
      <ul className="home-desktop-links">
        {links.map(([href, label]) => <li key={label}><Link href={href}>{label}</Link></li>)}
      </ul>
      <HomeMenu>
        <div className="home-menu-panel"><ul className="home-menu-links">
          {links.map(([href, label]) => <li key={label}><Link href={href}>{label}</Link></li>)}
        </ul></div>
      </HomeMenu>
      <Link className="home-account" href={accountHref}>{accountLabel}<ArrowIcon /></Link>
    </nav>
  </header>;
}
