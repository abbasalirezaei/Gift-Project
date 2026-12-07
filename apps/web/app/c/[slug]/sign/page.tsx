import { ContributorPage } from '../contributor-page';

export default async function SignPage({ params }: { params: Promise<{ slug: string }> }) {
  return <ContributorPage slug={(await params).slug} signature />;
}
