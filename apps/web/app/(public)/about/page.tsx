import { publicContent } from '../content';
import { PublicPage } from '../public-page';

export const metadata = { title: publicContent['about'][0] + ' | هم‌هدیه', description: publicContent['about'][1] };

export default function Page() {
  return <PublicPage slug="about" />;
}
