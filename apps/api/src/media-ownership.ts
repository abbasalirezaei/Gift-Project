import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export async function lockOwnedMedia(tx: Prisma.TransactionClient, id: unknown, ownerId: string, previousCardId?: string) {
  if (typeof id !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) {
    throw new BadRequestException('شناسهٔ تصویر معتبر نیست.');
  }
  const result = await tx.mediaAsset.updateMany({
    where: { id, storageProvider: 'S3', deletedAt: null, status: 'READY',
      OR: [{ ownerId }, ...(previousCardId ? [{ cardLayers: { some: { celebrationId: previousCardId } } }] : [])] },
    data: { updatedAt: new Date() },
  });
  if (!result.count) throw new BadRequestException('تصویر آماده نیست یا متعلق به حساب شما نیست.');
  return id.toLowerCase();
}
