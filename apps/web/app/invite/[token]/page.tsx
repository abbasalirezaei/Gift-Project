import Link from 'next/link';
import type { Metadata } from 'next';
import { translator } from '../../account/language';
import { browserLanguage } from '../../interface-language';
import { AuthShell } from '../../login/auth-shell';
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
  const locale = await browserLanguage();
  const t = translator(locale);
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token);
  const response = valid ? await giftApi('invitations/inspect', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token }),
  }).catch(() => null) : null;
  const invitation = response?.ok ? await response.json() as { expiresAt: string } : null;
  const activeSession = invitation ? await hasActiveSession() : false;

  return <AuthShell locale={locale} title={t('دعوت به هم‌مدیری جشن', 'Invitation to co-manage a celebration')}>
      {invitation ? <>
        <p>{t('با پذیرش دعوت، به ابزارهای هم‌مدیری این جشن دسترسی پیدا می‌کنید. با حساب دارای ایمیل تأییدشدهٔ دعوت‌شده پاسخ بدهید.',
          'Accepting gives you co-manager access to this celebration. Respond with the account that has the invited, verified email address.')}</p>
        <p>{t('مهلت پاسخ', 'Respond by')} · <time dateTime={invitation.expiresAt}>{new Intl.DateTimeFormat(locale === 'en-US' ? 'en-US' : 'fa-IR-u-ca-persian', { dateStyle: 'long', timeZone: 'Asia/Tehran' }).format(new Date(invitation.expiresAt))}</time></p>
        {activeSession ? <InvitationForm token={token} locale={locale} /> : <>
          <AccountForm destination={`/invite/${token}`} locale={locale} />
          <p><Link href="/register" className="text-link">{t('ثبت‌نام کنید', 'Create an account')}</Link> {t('و دوباره لینک دعوت را باز کنید.', 'and reopen the invitation link.')}</p>
        </>}
      </> : valid && response?.status !== 404 ? <>
        <p role="alert" className="form-error">{t('بررسی دعوت‌نامه ممکن نشد.', 'Could not check the invitation.')}</p>
        <Link className="button button-secondary" href={`/invite/${token}`}>{t('تلاش دوباره', 'Try again')}</Link>
      </> : <p role="status">{t('این دعوت‌نامه قابل استفاده نیست. از میزبان بخواهید دعوت تازه‌ای برایتان بفرستد.',
        'This invitation is unavailable. Ask the host to send a new one.')}</p>}
  </AuthShell>;
}
