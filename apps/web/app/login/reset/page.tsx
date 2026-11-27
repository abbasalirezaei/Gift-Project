import Link from 'next/link';
import { Brand } from '../../components';
import { ResetForm } from './reset-form';

export const metadata = { title: 'بازیابی رمز عبور | هم‌هدیه' };

export default function ResetPage() {
  return <main className="auth-page">
    <section className="auth-panel">
      <Link href="/" className="brand-link"><Brand /></Link>
      <div className="auth-heading"><h1>بازیابی رمز عبور</h1></div>
      <ResetForm />
      <p><Link className="text-link" href="/login">بازگشت به ورود</Link></p>
    </section>
  </main>;
}
