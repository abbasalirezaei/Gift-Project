import { notificationsQueue } from './background-queue';
import { prisma } from './db';
import { giftTransaction } from './gift-transaction';

export const reminderJob = 'occasion-reminder';

export async function enqueueDueReminders(now = new Date()) {
  const rows = await prisma.occasionReminder.findMany({
    where: { status: 'SCHEDULED', remindAt: { lte: now } },
    orderBy: [{ remindAt: 'asc' }, { id: 'asc' }], take: 100, select: { id: true, remindAt: true },
  });
  if (rows.length) await notificationsQueue.addBulk(rows.map(({ id, remindAt }) => ({
    name: reminderJob, data: { id, due: remindAt.toISOString() },
    opts: { jobId: `${reminderJob}-${id}-${+remindAt}`, removeOnComplete: true, removeOnFail: true },
  })));
}

export async function runReminder(data: Record<string, unknown>, now = new Date()) {
  const { id, due } = data;
  if (typeof id !== 'string' || !/^[\da-f-]{36}$/i.test(id) || typeof due !== 'string' || !Number.isFinite(Date.parse(due))) {
    throw new Error('Invalid reminder job');
  }
  const remindAt = new Date(due);
  if (remindAt > now) return;
  await giftTransaction(async tx => {
    const where = { id, remindAt, status: 'SCHEDULED' as const };
    const [reminder] = await tx.occasionReminder.updateManyAndReturn({
      where: { ...where, user: { deletedAt: null } }, data: { status: 'SENT' },
      select: { id: true, userId: true, recipientName: true, occasion: true },
    });
    if (!reminder) {
      await tx.occasionReminder.updateMany({ where: { ...where, user: { deletedAt: { not: null } } }, data: { status: 'CANCELLED' } });
      return;
    }
    await tx.notification.create({ data: { id, userId: reminder.userId, type: 'REMINDER',
      payload: { recipientName: reminder.recipientName, occasion: reminder.occasion, remindAt: due },
      deliveries: { create: { channel: 'EMAIL' } } } });
  }, true);
}
