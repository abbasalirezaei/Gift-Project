import { publicContent } from '../content';
import { PublicPage } from '../public-page';

export const metadata = { title: publicContent['faq'][0] + ' | هم‌هدیه', description: publicContent['faq'][1] };

export default function Page() {
  return <PublicPage slug="faq" />;
}
