import { translator } from '../../../../account/language';
import Link from 'next/link';
import { TeamControls } from '../team-controls';
import { ManagementPage, managementRead, managementLocale } from '../management-page';

export async function generateMetadata() {
  return { title: translator(await managementLocale())('اعضای جشن | هم‌هدیه', 'Celebration members | Hamhediyeh'), robots: { index: false } };
}

export default async function ParticipantsPage({ params }: { params: Promise<{ slug: string }> }) {
  const locale = await managementLocale();
  const t = translator(locale);
  const { slug } = await params;
  const page = await managementRead<{ title: string; status: string; owner: boolean; participants: {
    id: string; displayName: string; role: 'OWNER' | 'CO_ADMIN';
  }[] }>(slug, 'participants');
  return <ManagementPage current="participants" locale={locale} slug={slug} title={t("اعضای جشن", "Celebration members")}>
    {page ? <>
      <p>{page.title}</p>
      <ul className="manage-record-list">{page.participants.map(member => <li key={member.id}>
        <bdi>{member.displayName}</bdi> · {member.role === 'OWNER' ? t("میزبان", "Host") : t("هم‌مدیر", "Co-admin")}
      </li>)}</ul>
      {page.owner && <>
        <Link href={`/dashboard/manage/${encodeURIComponent(slug)}/invite`}> {t("دعوت‌نامه‌ها", "Invitations")} </Link>
        <TeamControls slug={slug} status={page.status} />
      </>}
    </> : <p role="alert"> {t("بارگیری اعضا ممکن نشد.", "Could not load members.")} </p>}
  </ManagementPage>;
}
