import { publicContent } from '../content';
import { PublicPage } from '../public-page';

export const metadata = { title: publicContent['blog'][0] + ' | هم‌هدیه', description: publicContent['blog'][1] };

export default function Page() {
  return <PublicPage slug="blog" />;
}
