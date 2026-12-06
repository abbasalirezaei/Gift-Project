import { publicContent } from '../content';
import { PublicPage } from '../public-page';

export const metadata = { title: publicContent['contact'][0] + ' | هم‌هدیه', description: publicContent['contact'][1] };

export default function Page() {
  return <PublicPage slug="contact" />;
}
