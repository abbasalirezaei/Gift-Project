const origin = process.env.NEXT_PUBLIC_GIFT_API_ORIGIN ?? 'http://127.0.0.1:4000';

export function mediaImageUrl(id: string, slug?: string) {
  const asset = encodeURIComponent(id);
  return new URL(slug ? `/api/celebrations/${encodeURIComponent(slug)}/media/${asset}` : `/api/media/${asset}/image`, origin).href;
}

export function cardImageUrl(slug: string, id: string, preview: boolean) {
  const celebration = encodeURIComponent(slug);
  const prefix = preview ? `owner/celebrations/${celebration}/card` : `celebrations/${celebration}/published-card`;
  return new URL(`/api/${prefix}/media/${encodeURIComponent(id)}`, origin).href;
}
