import { publicContent } from '../content';
import { PublicPage } from '../public-page';

export const metadata = { title: publicContent['terms'][0] + ' | هم‌هدیه', description: publicContent['terms'][1] };

export default function Page() {
  return <PublicPage slug="terms" />;
}
