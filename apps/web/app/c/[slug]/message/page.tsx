import { ContributorPage } from '../contributor-page';

export default async function MessagePage({ params }: { params: Promise<{ slug: string }> }) {
  return <ContributorPage slug={(await params).slug} />;
}
