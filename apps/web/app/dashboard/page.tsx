import { WorkspaceNav } from './workspace-nav';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { occasionLabels } from '../components';
import { giftApi, type Celebration } from '../data';
import { changeDisplayMode, editDraft } from './actions';
import { CardPicker } from './card-picker';
import { InviteLink } from './invite-link';
import { SaveButton } from './save-button';
import { selectedCardTheme } from '../template-selection';
import { formatGiftAmount } from '../create/quote';
import { interfaceLanguage } from '../interface-language';
import { translator } from '../account/language';
import './dashboard.css';

type OwnedCelebration = Celebration & { status: string; visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
  managementRole?: 'OWNER' | 'CO_ADMIN';
  contributionCount: number; collected: string | null; currency: string; scheduledDelivery: { status: string } | null;
  contributions?: { id: string; anonymous: boolean; guestName: string | null; message: { body: string } }[] };
const statusNames: Record<string, [string, string]> = {
  DRAFT: ['پیش‌نویس', 'Draft'], ACTIVE: ['فعال', 'Active'], PAUSED: ['متوقف', 'Paused'], CLOSED: ['بسته', 'Closed'],
  SENT: ['ارسال‌شده', 'Sent'], SCHEDULED: ['زمان‌بندی‌شده', 'Scheduled'],
};
const englishOccasion: Record<keyof typeof occasionLabels, string> = {
  BIRTHDAY: 'Birthday', WEDDING: 'Wedding', ANNIVERSARY: 'Anniversary', GRADUATION: 'Graduation', OTHER: 'Other',
};
type Upcoming = { id: string; recipientName: string; occasion: keyof typeof occasionLabels; remindAt: string };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ result?: string; theme?: string; q?: string; status?: string; page?: string }> }) {
  const { result, theme, q, status, page } = await searchParams;
  const search = typeof q === 'string' ? q.trim().slice(0, 120) : '';
  const filter = typeof status === 'string' && Object.hasOwn(statusNames, status) ? status : '';
  const index = typeof page === 'string' && /^[1-9]\d{0,4}$/.test(page) ? Number(page) : 1;
  const query = (n: number) => new URLSearchParams({ q: search, status: filter, page: String(n) }).toString();
  const selectedTheme = selectedCardTheme(theme);
  if (selectedTheme) redirect(`/create?theme=${selectedTheme}`);
  const token = (await cookies()).get('gift_session')?.value;
  if (!token) redirect('/login');
  const headers = { cookie: `gift_session=${encodeURIComponent(token)}` };
  const [response, adminAccess, reminders, locale] = await Promise.all([
    giftApi('owner/celebrations?' + query(index), { headers }).catch(() => null),
    giftApi('admin/access', { headers }).catch(() => null),
    giftApi('owner/celebrations/dashboard/upcoming', { headers }).catch(() => null),
    interfaceLanguage(headers),
  ]);
  if (response?.status === 401) redirect('/login');
  const payload = response?.ok ? await response.json().catch(() => null) : null;
  const celebrations = Array.isArray(payload?.items) ? payload.items as OwnedCelebration[] : null;
  const upcoming: Upcoming[] | null = reminders?.ok ? await reminders.json().catch(() => null) : null;
  const t = translator(locale);
  const statuses = Object.fromEntries(Object.entries(statusNames).map(([key, names]) => [key, t(...names)]));
  const occasions = locale === 'en-US' ? englishOccasion : occasionLabels;

  return (
    <div className="dashboard dashboard-home container" lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
      <WorkspaceNav locale={locale} current="dashboard" admin={adminAccess?.ok} />
      <main>
        <header className="dashboard-home-heading">
          <h1>{t("جشن‌های من","My celebrations")}</h1>
          <Link className="button button-primary" href="/create">{t("ساخت کارت","Create a card")}</Link>
        </header>
        {result === 'edit' && <p className="form-message" role="status">{t("تغییرات پیش‌نویس ذخیره شد.","Draft changes saved.")}</p>}
        {result === 'display-mode' && <p className="form-message" role="status">{t("حالت نمایش ذخیره شد.","Display mode saved.")}</p>}
        {result === 'publish' && <p className="form-message" role="status">{t("جشن با سطح دسترسی انتخاب‌شده فعال شد.","The celebration is active with the selected visibility.")}</p>}
        {result === 'update-error' && <p className="form-error" role="alert">{t("انجام تغییر تأیید نشد. وضعیت جشن را بررسی کنید.","Could not confirm the change. Check the celebration status.")}</p>}
        {result === 'logout-error' && <p className="form-error" role="alert">{t("خروج انجام نشد. دوباره تلاش کنید.","Could not sign out. Try again.")}</p>}
        {result === 'created' && <p className="form-message" role="status">{t("پیش‌نویس جشن ذخیره شد.","Celebration draft saved.")}</p>}
        {result === 'invalid' && <p className="form-error" role="alert">{t("عنوان و مناسبت را بررسی کنید و دوباره تلاش کنید.","Check the title and occasion and try again.")}</p>}
        {result === 'unavailable' && <p className="form-error" role="alert">{t("نتوانستیم ثبت جشن را تأیید کنیم. پیش از تلاش دوباره، فهرست جشن‌ها را بررسی کنید.","Could not confirm creation. Check your celebration list before trying again.")}</p>}
        <div className="dashboard-grid">
          <section aria-labelledby="my-celebrations">
            <h2 id="my-celebrations">{t("فهرست جشن‌ها","Celebrations")}</h2>
            <form className="dashboard-form" action="/dashboard">
              <label>{t("عنوان جشن یا نام گیرنده","Celebration title or recipient")}<input name="q" defaultValue={search} maxLength={120} /></label>
              <label>{t("وضعیت","Status")}<select name="status" defaultValue={filter}><option value="">{t("همه","All")}</option>
                {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
              <button type="submit">{t("جست‌وجو","Search")}</button>
            </form>
            {celebrations === null ? <p role="status">{t("فعلاً فهرست جشن‌ها در دسترس نیست. صفحه را دوباره بارگذاری کنید.","The celebration list is unavailable. Reload the page.")}</p> :
              celebrations.length === 0 ? <p>{search || filter || index > 1 ? t("جشنی با این مشخصات پیدا نشد.","No celebrations match.") : t("هنوز جشنی نساخته‌اید.","You have not created a celebration yet.")}</p> :
              <><dl className="dashboard-results-summary">
                <div><dt>{t('جشن‌ها در این صفحه', 'Celebrations on this page')}</dt><dd>{celebrations.length.toLocaleString(locale)}</dd></div>
                <div><dt>{t('فعال در این صفحه', 'Active on this page')}</dt><dd>{celebrations.filter(item => item.status === 'ACTIVE').length.toLocaleString(locale)}</dd></div>
                <div><dt>{t('پیش‌نویس در این صفحه', 'Drafts on this page')}</dt><dd>{celebrations.filter(item => item.status === 'DRAFT').length.toLocaleString(locale)}</dd></div>
              </dl><ul className="dashboard-list dashboard-celebrations">{celebrations.map((item) => (
                <li key={item.slug}>
                  <div className="dashboard-celebration-heading">
                    <div>
                      <h3 dir="auto">{item.title}</h3>
                      <div className="dashboard-celebration-badges">
                        <span className="ds-badge" data-tone={item.status === 'ACTIVE' ? 'success' : item.status === 'DRAFT' ? 'warning' : undefined}>{statuses[item.status] ?? item.status}</span>
                        <span>{occasions[item.occasion ?? 'OTHER']}{item.managementRole === 'CO_ADMIN' && t(' · هم‌مدیر', ' · Co-organizer')}</span>
                        {item.scheduledDelivery && statuses[item.scheduledDelivery.status] && <span className="ds-badge">{statuses[item.scheduledDelivery.status]}</span>}
                      </div>
                    </div>
                    <Link className="button button-secondary" href={`/dashboard/manage/${encodeURIComponent(item.slug)}`}>{t("مدیریت جشن","Manage celebration")}</Link>
                  </div>
                  <p>{item.contributionCount.toLocaleString(locale)} {t('مشارکت تأییدشده', 'confirmed contributions')}
                    {item.collected !== null && <> · <bdi>{formatGiftAmount(item.collected, item.currency, locale)}</bdi></>}</p>
                  {item.beneficiary && <p>{t("برای ","For ")}{item.beneficiary.displayName}</p>}
                  {item.description && <p dir="auto">{item.description}</p>}
                  <details className="dashboard-celebration-actions">
                    <summary>{t('گزینه‌های جشن', 'Celebration options')}</summary>
                  {(item.status === 'DRAFT' || item.status === 'ACTIVE') && (
                    <form className="dashboard-form" action={changeDisplayMode.bind(null, item.slug)}>
                      <label>{t("حالت نمایش","Display mode")}<select name="displayMode" defaultValue={item.displayMode ?? 'CARD'}>
                        <option value="CARD">{t("کارت","Card")}</option>
                        <option value="BOARD">{t("برد","Board")}</option>
                      </select></label>
                      <button type="submit" className="button button-small">{t("ذخیرهٔ حالت نمایش","Save display mode")}</button>
                    </form>
                  )}
                  {!!item.contributions?.length && <details>
                    <summary>{t("آخرین پیام‌های تبریک","Recent messages")}</summary>
                    {item.contributions.map(note => <blockquote key={note.id}>
                      <strong>{note.anonymous ? t("ناشناس","Anonymous") : note.guestName || t("مهمان","Guest")}</strong>
                      <p>{note.message.body}</p>
                    </blockquote>)}
                  </details>}
                  {item.status !== 'CLOSED' && <Link className="text-link" href={`/dashboard/design/${encodeURIComponent(item.slug)}`}>{t("ویرایش طرح","Edit design")}</Link>}
                  {(item.status === 'DRAFT' || item.visibility === 'PRIVATE') &&
                    <Link className="text-link" href={`/dashboard/preview/${encodeURIComponent(item.slug)}`}>
                      {item.status === 'DRAFT' ? t("پیش‌نمایش","Preview") : t("مشاهدهٔ جشن خصوصی","View private celebration")}
                    </Link>}
                  {item.status === 'ACTIVE' && (item.visibility === 'PRIVATE'
                    ? <p>{t("دسترسی خصوصی","Private access")}</p>
                    : <>
                      <Link className="text-link" href={`/celebrations/${encodeURIComponent(item.slug)}`}>{t("باز کردن صفحهٔ جشن","Open celebration")}</Link>
                      <InviteLink slug={item.slug} />
                    </>)}
                  {item.status === 'DRAFT' && item.managementRole === 'OWNER' && <details>
                    <summary>{t("ویرایش اطلاعات جشن","Edit celebration details")}</summary>
                    <form className="dashboard-form" action={editDraft.bind(null, item.slug)}>
                      <label>{t("عنوان جشن","Celebration title")}<input name="title" required maxLength={120} defaultValue={item.title} /></label>
                      <label>{t("مناسبت","Occasion")}<select name="occasion" defaultValue={item.occasion ?? 'OTHER'}>
                        {Object.entries(occasions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select></label>
                      <label>{t("توضیحات","Description")}<textarea name="description" rows={3} maxLength={2000} defaultValue={item.description ?? ''} /></label>
                      <CardPicker selected={item.cardTheme} beneficiary={item.beneficiary?.displayName} />
                      <SaveButton />
                    </form>
                  </details>}
                  </details>
                </li>
              ))}</ul></>}
            {(index > 1 || (payload?.hasMore && index < 99999)) && <nav aria-label={t("صفحه‌های جشن‌ها","Celebration pages")}>
              {index > 1 && <Link href={'/dashboard?' + query(index - 1)}>{t("صفحهٔ قبل","Previous page")}</Link>}
              <span aria-current="page">{t('صفحهٔ ', 'Page ')}{index.toLocaleString(locale)} </span>
              {payload?.hasMore && index < 99999 && <Link href={'/dashboard?' + query(index + 1)}>{t("صفحهٔ بعد","Next page")}</Link>}
            </nav>}
          </section>
          <section aria-labelledby="upcoming-celebrations">
            <h2 id="upcoming-celebrations">{t("مناسبت‌های پیش رو","Upcoming occasions")}</h2>
            {upcoming === null ? <p>{t("دریافت یادآورها ممکن نشد.","Could not load reminders.")}</p> : upcoming.length === 0 ? <p>{t("یادآور آینده‌ای ثبت نشده است.","There are no upcoming reminders.")}</p> :
              <ul>{upcoming.map(row => <li key={row.id}>{occasions[row.occasion]} · {row.recipientName} · {t('یادآوری در', 'Reminder on')} {new Date(row.remindAt).toLocaleDateString(locale, { timeZone: 'Asia/Tehran' })}</li>)}</ul>}
          </section>
        </div>
      </main>
    </div>
  );
}
