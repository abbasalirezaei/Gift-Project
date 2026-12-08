import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { logger } from './logger';

export async function endCelebration(where: Prisma.CelebrationWhereInput, id: string, archivedAt?: Date) {
  return prisma.$transaction(async tx => {
    const updated = await tx.celebration.updateMany({
      where: { AND: [where, { id, OR: [
        { scheduledDelivery: null }, { scheduledDelivery: { status: { not: 'PROCESSING' } } },
      ] }] },
      data: { status: 'CLOSED', visibility: 'PRIVATE', ...(archivedAt ? { archivedAt } : {}) },
    });
    if (!updated.count) return false;
    await tx.scheduledDelivery.updateMany({
      where: { celebrationId: id, status: 'SCHEDULED' }, data: { status: 'CANCELLED', recipientTokenHash: null },
    });
    await tx.occasionReminder.updateMany({
      where: { celebrationId: id, status: 'SCHEDULED' }, data: { status: 'CANCELLED' },
    });
    return true;
  });
}

export async function expireCelebrations(now = new Date()) {
  const where: Prisma.CelebrationWhereInput = {
    status: { in: ['ACTIVE', 'PAUSED'] }, expiresAt: { lte: now },
    OR: [{ scheduledDelivery: null }, { scheduledDelivery: { status: { not: 'PROCESSING' } } }],
  };
  const due = await prisma.celebration.findMany({
    where, orderBy: [{ expiresAt: 'asc' }, { id: 'asc' }], take: 100, select: { id: true },
  });
  let closed = 0;
  for (const { id } of due) {
    if (await endCelebration(where, id)) closed++;
  }
  return closed;
}

@Injectable()
export class CelebrationExpiryJob implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setTimeout>;
  private pending?: Promise<void>;
  private stopped = false;

  onModuleInit() { this.schedule(); }

  async onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.pending;
  }

  private schedule() {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.pending = expireCelebrations()
        .then(count => { if (count) logger.info({ count }, 'celebrations expired'); })
        .catch(() => { logger.error('celebration expiry check failed'); })
        .finally(() => this.schedule());
    }, 60_000);
    this.timer.unref();
  }
}
