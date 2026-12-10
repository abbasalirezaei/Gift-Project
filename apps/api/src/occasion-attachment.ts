import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { publicCelebrationScope } from './celebration-presentation';

export function shareableOccasionAttachment(userId: string): Prisma.CelebrationWhereInput {
  return { ...publicCelebrationScope(), archivedAt: null, members: { some: { userId, role: 'OWNER' } } };
}

export async function assertOccasionAttachment(db: Prisma.TransactionClient, userId: string, id?: string | null) {
  if (id && !await db.celebration.findFirst({ where: { ...shareableOccasionAttachment(userId), id }, select: { id: true } })) {
    throw new BadRequestException({ code: 'ATTACHMENT_UNAVAILABLE', message: 'کارت یا برد دیگر قابل اشتراک نیست.' });
  }
}
