import { notFound } from 'next/navigation';
import { localizedOccasion, occasionCatalog } from '../../../occasion-catalog';
import { translator } from '../../../account/language';
import { browserLanguage } from '../../../interface-language';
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
  if (!entry) return {};
  const locale = await browserLanguage();
  const { title, description } = localizedOccasion(entry, locale);
  return {
    title: translator(locale)(`کارت ${title} | هم‌هدیه`, `${title} cards | Hamhediyeh`),
    description,
  };
}

export default async function OccasionPage({ params, searchParams }: Props) {
  const { occasion } = await params;
  const entry = occasionCatalog.find(({ slug }) => slug === occasion);
  if (!entry) notFound();
  return <Gallery occasion={entry} query={await searchParams} />;
}
