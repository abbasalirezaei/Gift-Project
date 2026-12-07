import Link from 'next/link';
import { TeamControls } from '../team-controls';
import { ManagementPage, managementRead } from '../management-page';

export const metadata = { title: 'اعضای جشن | هم‌هدیه', robots: { index: false } };

export default async function ParticipantsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await managementRead<{ title: string; status: string; owner: boolean; participants: {
    id: string; displayName: string; role: 'OWNER' | 'CO_ADMIN';
  }[] }>(slug, 'participants');
  return <ManagementPage slug={slug} title="اعضای جشن">
    {page ? <>
      <p>{page.title}</p>
      <ul className="dashboard-list">{page.participants.map(member => <li key={member.id}>
        <bdi>{member.displayName}</bdi> · {member.role === 'OWNER' ? 'میزبان' : 'هم‌مدیر'}
      </li>)}</ul>
      {page.owner && <>
        <Link href={`/dashboard/manage/${encodeURIComponent(slug)}/invite`}>دعوت‌نامه‌ها</Link>
        <TeamControls slug={slug} status={page.status} />
      </>}
    </> : <p role="alert">بارگیری اعضا ممکن نشد.</p>}
  </ManagementPage>;
}
