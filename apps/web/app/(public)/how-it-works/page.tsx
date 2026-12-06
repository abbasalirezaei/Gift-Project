import { publicContent } from '../content';
import { PublicPage } from '../public-page';

export const metadata = { title: publicContent['how-it-works'][0] + ' | هم‌هدیه', description: publicContent['how-it-works'][1] };

export default function Page() {
  return <PublicPage slug="how-it-works" />;
}
