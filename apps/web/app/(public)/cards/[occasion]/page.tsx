import { notFound } from 'next/navigation';
import { occasionCatalog } from '../../../occasion-catalog';
import { Gallery, type GalleryQuery } from '../gallery';

type Props = {
  params: Promise<{ occasion: string }>;
  searchParams: Promise<GalleryQuery>;
};

export function generateStaticParams() {
  return occasionCatalog.map(({ slug }) => ({ occasion: slug }));
}

export async function generateMetadata({ params }: Props) {
  const { occasion } = await params;
  const entry = occasionCatalog.find(({ slug }) => slug === occasion);
  return entry ? { title: `کارت ${entry.title} | هم‌هدیه`, description: entry.description } : {};
}

export default async function OccasionPage({ params, searchParams }: Props) {
  const { occasion } = await params;
  const entry = occasionCatalog.find(({ slug }) => slug === occasion);
  if (!entry) notFound();
  return <Gallery occasion={entry} query={await searchParams} />;
}
