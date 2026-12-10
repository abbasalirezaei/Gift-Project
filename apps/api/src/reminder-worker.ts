import { notificationsQueue } from './background-queue';
import { prisma } from './db';
import { giftTransaction } from './gift-transaction';
import { nextAnnualOccasion } from './annual-occasion';

export const reminderJob = 'occasion-reminder';
const advanceMs = 2 * 86_400_000;

export async function enqueueDueReminders(now = new Date()) {
  const [rows, upcoming, alerts] = await Promise.all([prisma.occasionReminder.findMany({
    where: { status: 'SCHEDULED', remindAt: { lte: now } },
    orderBy: [{ remindAt: 'asc' }, { id: 'asc' }], take: 100, select: { id: true, remindAt: true },
  }), prisma.occasionReminder.findMany({
    where: { customAlerts: false, status: 'SCHEDULED', remindAt: { gt: now, lte: new Date(+now + advanceMs) }, user: { deletedAt: null },
      OR: [{ advanceNotifiedFor: null }, { NOT: { advanceNotifiedFor: { equals: prisma.occasionReminder.fields.remindAt } } }] },
    orderBy: [{ remindAt: 'asc' }, { id: 'asc' }], take: 100, select: { id: true, remindAt: true },
  }), prisma.occasionAlert.findMany({
    where: { dueAt: { lte: now }, sentAt: null,
      reminder: { status: 'SCHEDULED', user: { deletedAt: null } } },
    orderBy: [{ dueAt: 'asc' }, { id: 'asc' }], take: 100, select: { id: true },
  })]);
  const jobs = [...rows.map(row => ({ ...row, phase: 'due' })), ...upcoming.map(row => ({ ...row, phase: 'advance' }))];
  if (jobs.length || alerts.length) await notificationsQueue.addBulk([...jobs.map(({ id, remindAt, phase }) => ({
    name: reminderJob, data: { id, due: remindAt.toISOString(), phase },
    opts: { jobId: `${reminderJob}-${phase}-${id}-${+remindAt}`, removeOnComplete: true, removeOnFail: true },
  })), ...alerts.map(({ id }) => ({
    name: reminderJob, data: { id, phase: 'custom' },
    opts: { jobId: `${reminderJob}-custom-${id}`, removeOnComplete: true, removeOnFail: true },
  }))]);
}

async function runCustomAlert(id: string, now: Date) {
  await giftTransaction(async tx => {
    const [claimed] = await tx.occasionAlert.updateManyAndReturn({
      where: { id, sentAt: null, dueAt: { lte: now }, reminder: { status: 'SCHEDULED', user: { deletedAt: null } } },
      data: { sentAt: now }, select: { id: true },
    });
    if (!claimed) return;
    const alert = await tx.occasionAlert.findUniqueOrThrow({ where: { id }, include: { reminder: true } });
    const { userId, recipientName, occasion, remindAt } = alert.reminder;
    await tx.notification.create({ data: {
      userId, type: 'REMINDER', visible: alert.inApp,
      payload: { recipientName, occasion, remindAt: remindAt.toISOString(), phase: now < remindAt ? 'advance' : 'due' },
      ...(alert.email && { deliveries: { create: { channel: 'EMAIL' } } }),
    } });
  }, true);
}

export async function runReminder(data: Record<string, unknown>, now = new Date()) {
  const { id, due } = data;
  if (typeof id === 'string' && /^[\da-f-]{36}$/i.test(id) && data.phase === 'custom') return runCustomAlert(id, now);
  if (typeof id !== 'string' || !/^[\da-f-]{36}$/i.test(id) || typeof due !== 'string' || !Number.isFinite(Date.parse(due))) {
    throw new Error('Invalid reminder job');
  }
  const remindAt = new Date(due);
  if (data.phase === 'advance') {
    if (remindAt <= now || +remindAt - +now > advanceMs) return;
    await giftTransaction(async tx => {
      const [reminder] = await tx.occasionReminder.updateManyAndReturn({
        where: { id, remindAt, customAlerts: false, status: 'SCHEDULED', user: { deletedAt: null },
          OR: [{ advanceNotifiedFor: null }, { advanceNotifiedFor: { not: remindAt } }] },
        data: { advanceNotifiedFor: remindAt }, select: { userId: true, recipientName: true, occasion: true },
      });
      if (!reminder) return;
      await tx.notification.create({ data: {
        userId: reminder.userId, type: 'REMINDER',
        payload: { recipientName: reminder.recipientName, occasion: reminder.occasion, remindAt: due, phase: 'advance' },
        deliveries: { create: { channel: 'EMAIL' } },
      } });
    }, true);
    return;
  }
  if (remindAt > now) return;
  await giftTransaction(async tx => {
    const where = { id, remindAt, status: 'SCHEDULED' as const };
    // Let due custom alerts claim their rows before closing the occasion.
    if (await tx.occasionAlert.findFirst({ where: { reminderId: id, sentAt: null, dueAt: { lte: now },
      reminder: { ...where, customAlerts: true, user: { deletedAt: null } } }, select: { id: true } })) return;
    const [reminder] = await tx.occasionReminder.updateManyAndReturn({
      where: { ...where, user: { deletedAt: null } }, data: { status: 'SENT' },
      select: { id: true, userId: true, recipientName: true, occasion: true, recipientEmail: true, recipientMessage: true,
        attachedCelebrationId: true, customAlerts: true, annualDay: true },
    });
    if (!reminder) {
      await tx.occasionReminder.updateMany({ where: { ...where, user: { deletedAt: { not: null } } }, data: { status: 'CANCELLED' } });
      return;
    }
    if (!reminder.customAlerts || reminder.recipientEmail) await tx.notification.create({ data: {
      ...(reminder.annualDay === null && { id }), userId: reminder.userId, type: 'REMINDER', visible: !reminder.customAlerts,
      payload: { recipientName: reminder.recipientName, occasion: reminder.occasion, remindAt: due },
      deliveries: { create: { channel: 'EMAIL', recipientEmail: reminder.recipientEmail,
        recipientMessage: reminder.recipientMessage, attachedCelebrationId: reminder.attachedCelebrationId } } } });
    if (reminder.annualDay !== null) {
      let next = nextAnnualOccasion(remindAt, reminder.annualDay);
      while (next <= now) next = nextAnnualOccasion(next, reminder.annualDay);
      const alerts = await tx.occasionAlert.findMany({ where: { reminderId: id, repeat: true },
        select: { dueAt: true, inApp: true, email: true } });
      await tx.occasionAlert.deleteMany({ where: { reminderId: id } });
      if (alerts.length) await tx.occasionAlert.createMany({ data: alerts.map(alert => ({
        ...alert, reminderId: id, dueAt: new Date(+alert.dueAt + +next - +remindAt),
      })) });
      await tx.occasionReminder.update({ where: { id }, data: {
        remindAt: next, status: 'SCHEDULED', advanceNotifiedFor: null, recipientEmail: null, recipientMessage: null, attachedCelebrationId: null,
      } });
    }
  }, true);
}
