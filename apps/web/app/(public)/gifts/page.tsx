import { publicContent } from '../content';
import { PublicPage } from '../public-page';

export const metadata = { title: publicContent['gifts'][0] + ' | هم‌هدیه', description: publicContent['gifts'][1] };

export default function Page() {
  return <PublicPage slug="gifts" />;
}
