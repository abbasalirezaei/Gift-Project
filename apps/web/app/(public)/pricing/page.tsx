import { publicContent } from '../content';
import { PublicPage } from '../public-page';

export const metadata = { title: publicContent['pricing'][0] + ' | هم‌هدیه', description: publicContent['pricing'][1] };

export default function Page() {
  return <PublicPage slug="pricing" />;
}
