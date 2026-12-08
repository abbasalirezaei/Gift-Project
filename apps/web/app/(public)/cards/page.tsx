import { Gallery, type GalleryQuery } from './gallery';
import { translator } from '../../account/language';
import { browserLanguage } from '../../interface-language';

export async function generateMetadata() {
  const t = translator(await browserLanguage());
  return {
    title: t('گالری کارت‌ها | هم‌هدیه', 'Card gallery | Hamhediyeh'),
    description: t('طرح کارت گروهی را برای مناسبت خود پیدا کنید.', 'Find a group card design for your occasion.'),
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<GalleryQuery> }) {
  return <Gallery query={await searchParams} />;
}
