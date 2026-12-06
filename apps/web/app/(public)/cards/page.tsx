import { Gallery, type GalleryQuery } from './gallery';

export const metadata = { title: 'گالری کارت‌ها | هم‌هدیه', description: 'طرح کارت گروهی را برای مناسبت خود پیدا کنید.' };

export default async function Page({ searchParams }: { searchParams: Promise<GalleryQuery> }) {
  return <Gallery query={await searchParams} />;
}
