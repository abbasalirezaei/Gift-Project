import { localDate, ManagementPage, managementRead } from '../management-page';

const events: Record<string, string> = {
  CREATED: 'جشن ساخته شد', ARCHIVED: 'جشن بایگانی شد', MESSAGE_ONLY: 'پیام ثبت شد',
  FINANCIAL: 'مشارکت مالی ثبت شد', MESSAGE_REMOVED: 'پیام از نمایش خارج شد',
  INVITE_ACCEPTED: 'دعوت هم‌مدیری پذیرفته شد', SHARE_CREATED: 'پیوند اشتراک ساخته شد', SHARE_REVOKED: 'پیوند اشتراک لغو شد',
};

export default async function ActivityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await managementRead<{ title: string; events: { id: string; type: string; at: string }[] }>(slug, 'activity');
  return <ManagementPage slug={slug} title="فعالیت اخیر">
    {!page ? <p role="alert">بارگیری فعالیت‌ها انجام نشد.</p> : <>
      <p>{page.title}</p>
      <ol className="dashboard-list">{page.events.map(event => <li key={event.id}>
        {events[event.type] ?? event.type} · <time dateTime={event.at}>{localDate.format(new Date(event.at))}</time>
      </li>)}</ol>
    </>}
  </ManagementPage>;
}
