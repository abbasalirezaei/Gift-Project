import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { prisma } from './db';

export async function giftTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034') throw error;
      if (attempt === 2) throw new ConflictException('هدیهٔ گروهی هم‌زمان تغییر کرد. دوباره تلاش کنید.');
    }
  }
}
