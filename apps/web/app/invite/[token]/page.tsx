import Link from 'next/link';
import type { Metadata } from 'next';
import { Brand } from '../../components';
import { giftApi } from '../../data';
import { AccountForm } from '../../login/account-form';
import { hasActiveSession } from '../../session';
import { InvitationForm } from './invitation-form';

export const metadata: Metadata = {
  title: 'دعوت‌نامه | هم‌هدیه',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token);
  const response = valid ? await giftApi('invitations/inspect', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token }),
  }).catch(() => null) : null;
  const invitation = response?.ok ? await response.json() as { expiresAt: string } : null;
  const activeSession = invitation ? await hasActiveSession() : false;

  return <main className="auth-page">
    <section className="auth-panel" aria-labelledby="invite-title">
      <Link href="/" className="brand-link"><Brand /></Link>
      <div className="auth-heading"><h1 id="invite-title">دعوت‌نامهٔ هم‌هدیه</h1></div>
      {invitation ? <>
        <p>برای همکاری در مدیریت یک جشن دعوت شده‌اید. با حساب دارای ایمیل تأییدشدهٔ دعوت‌شده پاسخ بدهید.</p>
        <p>مهلت پاسخ: <time dateTime={invitation.expiresAt}>{new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'long', timeZone: 'Asia/Tehran' }).format(new Date(invitation.expiresAt))}</time></p>
        {activeSession ? <InvitationForm token={token} /> : <>
          <AccountForm destination={`/invite/${token}`} />
          <p>حساب ندارید؟ <Link href="/register" className="text-link">ثبت‌نام کنید</Link> و دوباره لینک دعوت را باز کنید.</p>
        </>}
      </> : <p role="status">{valid && response?.status !== 404 ? 'بررسی دعوت‌نامه ممکن نشد. کمی بعد دوباره تلاش کنید.' : 'این دعوت‌نامه نامعتبر است یا دیگر قابل استفاده نیست.'}</p>}
    </section>
    <aside className="auth-art" aria-hidden="true"><div className="auth-envelope" /></aside>
  </main>;
}
