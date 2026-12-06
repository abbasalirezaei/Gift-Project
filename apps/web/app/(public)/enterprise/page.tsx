import { publicContent } from '../content';
import { PublicPage } from '../public-page';

export const metadata = { title: publicContent['enterprise'][0] + ' | هم‌هدیه', description: publicContent['enterprise'][1] };

export default function Page() {
  return <PublicPage slug="enterprise" />;
}
