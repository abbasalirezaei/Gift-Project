import { translator } from '../../../../account/language';
import { ManagementPage, managementRead, managementLocale, managementDate } from '../management-page';


export default async function ActivityPage({ params }: { params: Promise<{ slug: string }> }) {
  const locale = await managementLocale();
  const t = translator(locale);
  const events: Record<string, string> = {
    CREATED: t("جشن ساخته شد", "Celebration created"), ARCHIVED: t("جشن بایگانی شد", "Celebration archived"), MESSAGE_ONLY: t("پیام ثبت شد", "Message posted"),
    FINANCIAL: t("مشارکت مالی ثبت شد", "Financial contribution recorded"), MESSAGE_REMOVED: t("پیام از نمایش خارج شد", "Message removed from view"),
    INVITE_ACCEPTED: t("دعوت هم‌مدیری پذیرفته شد", "Co-admin invitation accepted"), SHARE_CREATED: t("پیوند اشتراک ساخته شد", "Share link created"), SHARE_REVOKED: t("پیوند اشتراک لغو شد", "Share link revoked"),
  };
  const localDate = managementDate(locale);
  const { slug } = await params;
  const page = await managementRead<{ title: string; events: { id: string; type: string; at: string }[] }>(slug, 'activity');
  return <ManagementPage current="activity" locale={locale} slug={slug} title={t("فعالیت اخیر", "Recent activity")}>
    {!page ? <p role="alert"> {t("بارگیری فعالیت‌ها انجام نشد.", "Could not load activity.")} </p> : <>
      <p>{page.title}</p>
      <ol className="manage-record-list">{page.events.map(event => <li key={event.id}>
        {events[event.type] ?? event.type} · <time dateTime={event.at}>{localDate.format(new Date(event.at))}</time>
      </li>)}</ol>
    </>}
  </ManagementPage>;
}
