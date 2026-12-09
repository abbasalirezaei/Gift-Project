import { giftApi } from '../../data';

export type AvailableDesignAssets = Partial<Record<'sticker' | 'font' | 'background' | 'theme', { id: string }[]>>;

export async function readAvailableDesignAssets(headers: HeadersInit): Promise<AvailableDesignAssets> {
  const response = await giftApi('design-assets', { headers }).catch(() => null);
  if (!response?.ok) return {};
  const { categories } = await response.json() as { categories?: AvailableDesignAssets };
  return categories ?? {};
}
