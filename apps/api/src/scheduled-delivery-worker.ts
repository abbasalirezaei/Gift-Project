import { notificationsQueue, startNotificationWorker } from './background-queue';
import { prisma } from './db';
import { giftTransaction } from './gift-transaction';
import { logger } from './logger';
import { reminderJob, runReminder } from './reminder-worker';
import { emailJob, runNotificationEmail } from './notification-email';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const name = 'celebration-delivery';

export async function enqueueDueDeliveries(now = new Date()) {
  const rows = await prisma.scheduledDelivery.findMany({
    where: { status: 'SCHEDULED', scheduledFor: { lte: now } },
    orderBy: [{ scheduledFor: 'asc' }, { id: 'asc' }], take: 100, select: { id: true, idempotencyKey: true },
  });
  if (rows.length) await notificationsQueue.addBulk(rows.map(({ id, idempotencyKey }) => ({
    name, data: { id, idempotencyKey }, opts: { jobId: `${name}-${idempotencyKey}`, removeOnComplete: true, removeOnFail: true },
  })));
}

export function startDeliveryWorker() {
  const worker = startNotificationWorker(async job => {
    if (job.name === reminderJob) return runReminder(job.data);
    if (job.name === emailJob) return runNotificationEmail(job.data);
    if (job.name !== name) throw new Error('Unsupported notification job');
    const { id, idempotencyKey } = job.data;
    if (typeof id !== 'string' || !uuid.test(id) || typeof idempotencyKey !== 'string' || !uuid.test(idempotencyKey)) {
      throw new Error('Invalid delivery work item');
    }
    const now = new Date();
    await giftTransaction(async tx => {
      const where = { id, idempotencyKey, status: 'SCHEDULED' as const, scheduledFor: { lte: now } };
      const [applied] = await tx.scheduledDelivery.updateManyAndReturn({
        where: { ...where, celebration: { status: 'ACTIVE', archivedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } },
        data: { status: 'SENT', deliveredAt: now, attempts: { increment: 1 } },
        select: { celebrationId: true },
      });
      if (!applied) {
        await tx.scheduledDelivery.updateMany({ where, data: { status: 'CANCELLED', recipientTokenHash: null } });
        return;
      }
      const celebration = await tx.celebration.findUniqueOrThrow({ where: { id: applied.celebrationId }, select: {
        title: true, members: { where: { role: 'OWNER', user: { deletedAt: null } }, select: { userId: true } },
      } });
      for (const member of celebration.members) {
        await tx.notification.create({ data: {
          userId: member.userId, type: 'DELIVERY', payload: { title: celebration.title },
          deliveries: { create: { channel: 'EMAIL' } },
        } });
      }
    });
  });
  worker.on('error', () => logger.error('celebration delivery worker unavailable'));
  return worker;
}
