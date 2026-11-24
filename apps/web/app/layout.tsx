import type { ReactNode } from 'react';
import './style.css';

export const metadata = { title: 'Gift Project', description: 'هدیهٔ گروهی برای آدم‌های عزیزمان' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fa" dir="rtl"><body>{children}</body></html>;
}
