import { publicContent } from '../content';
import { PublicPage } from '../public-page';

export const metadata = { title: publicContent['privacy'][0] + ' | هم‌هدیه', description: publicContent['privacy'][1] };

export default function Page() {
  return <PublicPage slug="privacy" />;
}
