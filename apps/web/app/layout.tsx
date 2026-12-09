import type { ReactNode } from 'react';
import './style.css';
import './design-system.css';
import './ui.css';
import { ToastProvider } from './ui';

export const metadata = { title: 'Gift Project', description: 'هدیهٔ گروهی برای آدم‌های عزیزمان' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fa" dir="rtl" data-scroll-behavior="smooth"><body><ToastProvider>{children}</ToastProvider></body></html>;
}
