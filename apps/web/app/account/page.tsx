import Link from 'next/link';
import { redirect } from 'next/navigation';
import { sessionHeaders } from '../session';
import { giftApi } from '../data';
import '../dashboard/dashboard.css';

async function updateProfile(form: FormData) {
  'use server';
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi('account/profile', {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ displayName: form.get('displayName') }),
  }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  redirect(response?.ok ? '/account?result=saved' : '/account?result=error');
}

export default async function Account({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi('auth/me', { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (!response?.ok) return <main><p role="alert">اطلاعات حساب موقتاً در دسترس نیست.</p></main>;
  const { user } = await response.json();
  const { result } = await searchParams;
  return <main className="dashboard">
    <Link href="/dashboard">بازگشت به داشبورد</Link>
    <h1>حساب کاربری</h1>
    <p>ایمیل حساب <bdi>{user.email}</bdi></p>
    <form className="dashboard-form" action={updateProfile}>
      <label>نام نمایشی<input name="displayName" required maxLength={100} defaultValue={user.displayName} /></label>
      <button className="button button-primary">ذخیرهٔ نام</button>
    </form>
    {result === 'saved' && <p role="status">نام شما ذخیره شد.</p>}
    {result === 'error' && <p role="alert">ذخیرهٔ نام انجام نشد.</p>}
  </main>;
}
