import { localDate, ManagementPage, managementRead } from '../management-page';
import { InvitationControls } from './invitation-controls';

type Invitation = { id: string; invitedEmail: string | null; expiresAt: string; acceptedAt: string | null; revokedAt: string | null };
export const metadata = { title: 'دعوت‌نامه‌های جشن | هم‌هدیه', robots: { index: false }, referrer: 'no-referrer' as const };

export default async function HostInvitationsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await managementRead<{ invitations: Invitation[]; status: string }>(slug, 'invitations');
  const open = !!page && page.status !== 'CLOSED';
  return <ManagementPage current="invite" slug={slug} title="دعوت‌نامه‌های هم‌مدیری">
    {open && <InvitationControls slug={slug} />}
    {!page && <p role="alert">بارگیری دعوت‌نامه‌ها ممکن نشد.</p>}
    {page?.invitations.length === 0 && <p>دعوت‌نامه‌ای ثبت نشده است.</p>}
    <ul className="manage-record-list">{page?.invitations.map(invite => {
      const expired = new Date(invite.expiresAt) <= new Date();
      const label = invite.acceptedAt ? 'پذیرفته‌شده' : invite.revokedAt ? 'غیرفعال' : expired ? 'منقضی' : 'در انتظار پاسخ';
      return <li key={invite.id}>
        <div className="manage-section-heading">
          <strong><bdi>{invite.invitedEmail ?? 'بدون ایمیل'}</bdi></strong>
          <span className="ds-badge" data-tone={invite.acceptedAt ? 'success' : expired || invite.revokedAt ? undefined : 'warning'}>{label}</span>
        </div>
        <p>مهلت: <time dateTime={invite.expiresAt}>{localDate.format(new Date(invite.expiresAt))}</time></p>
        <InvitationControls slug={slug} id={invite.id} disabled={!open || !!invite.acceptedAt || !!invite.revokedAt} />
      </li>;
    })}</ul>
  </ManagementPage>;
}
