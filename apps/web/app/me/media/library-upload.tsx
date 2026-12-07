'use client';

import { useRouter } from 'next/navigation';
import { MediaUpload } from '../../media/upload';

export function LibraryUpload() {
  const router = useRouter();
  return <MediaUpload onUploaded={() => router.refresh()} />;
}
