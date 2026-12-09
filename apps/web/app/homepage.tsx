import Link from 'next/link';
import { translator } from './account/language';
import { Brand } from './components';
import { HomeMenu } from './home-menu';
import './homepage.css';

export function PublicHeader({ locale = 'fa-IR', pathname, accountHref = '/login', accountLabel }: {
  locale?: string;
  pathname: string;
  accountHref?: string;
  accountLabel?: string;
}) {
  const t = translator(locale);
  const links = [
    ['/cards', t('طرح‌های کارت', 'Card designs')],
    ['/how-it-works', t('روند ساخت', 'How it works')],
    ['/help', t('راهنما', 'Help')],
  ] as const;
  const items = links.map(([href, label]) => (
    <li key={href}>
      <Link href={href} aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}>{label}</Link>
    </li>
  ));
  return <header className="public-shell-header">
    <nav className="public-shell-width public-shell-nav" aria-label={t('ناوبری اصلی', 'Main navigation')}>
      <Link href="/" className="brand-link" aria-label={t('هم‌هدیه، صفحهٔ اصلی', 'Hamhediyeh home')}><Brand /></Link>
      <ul className="home-desktop-links">{items}</ul>
      <HomeMenu label={t('منو', 'Menu')}><ul className="home-menu-links">{items}</ul></HomeMenu>
      <Link className="public-shell-account button button-secondary" href={accountHref}>{accountLabel ?? t('ورود', 'Sign in')}</Link>
    </nav>
  </header>;
}

export function PublicFooter({ locale = 'fa-IR' }: { locale?: string }) {
  const t = translator(locale);
  const links = [
    ['/help', t('راهنما', 'Help')], ['/about', t('دربارهٔ ما', 'About us')],
    ['/contact', t('تماس', 'Contact')], ['/privacy', t('حریم خصوصی', 'Privacy')],
    ['/terms', t('شرایط استفاده', 'Terms of use')],
  ] as const;
  return <footer className="public-shell-footer">
    <div className="public-shell-width public-shell-footer-inner">
      <Link href="/" className="brand-link" aria-label={t('هم‌هدیه، صفحهٔ اصلی', 'Hamhediyeh home')}><Brand /></Link>
      <nav aria-label={t('پیوندهای پایین صفحه', 'Footer links')}>
        {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
      </nav>
    </div>
  </footer>;
}
