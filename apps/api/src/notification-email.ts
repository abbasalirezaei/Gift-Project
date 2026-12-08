import { createTransport } from 'nodemailer';
import { notificationsQueue } from './background-queue';
import { prisma } from './db';
import { notificationText } from './notifications';

export const emailJob = 'notification-email';
const maxAttempts = 5;

export async function enqueueDueEmail(now = new Date()) {
  const rows = await prisma.notificationDelivery.findMany({
    where: { channel: 'EMAIL', status: 'PENDING', OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }] },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 100, select: { id: true },
  });
  if (rows.length) await notificationsQueue.addBulk(rows.map(({ id }) => ({
    name: emailJob, data: { id }, opts: { jobId: `${emailJob}-${id}`, removeOnComplete: true, removeOnFail: true },
  })));
}

export async function runNotificationEmail(data: Record<string, unknown>, now = new Date()) {
  const { id } = data;
  if (typeof id !== 'string' || !/^[\da-f-]{36}$/i.test(id)) throw new Error('Invalid notification email job');
  const [delivery] = await prisma.notificationDelivery.updateManyAndReturn({
    where: { id, channel: 'EMAIL', status: 'PENDING', OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }] },
    data: { nextAttemptAt: new Date(+now + 90_000), attempts: { increment: 1 } }, select: { attempts: true },
  });
  if (!delivery) return;
  const where = { id, status: 'PENDING' as const, attempts: delivery.attempts };
  const finish = (status: 'SKIPPED' | 'FAILED' | 'SENT', lastError: string | null = null) =>
    prisma.notificationDelivery.updateMany({ where, data: { status, lastError, nextAttemptAt: null,
      deliveredAt: status === 'SENT' ? new Date() : null } });
  if (delivery.attempts > maxAttempts) return finish('FAILED', 'attempt-limit');
  const row = await prisma.notificationDelivery.findUniqueOrThrow({ where: { id }, select: { notification: { select: {
    id: true, type: true, payload: true, user: { select: { email: true, deletedAt: true, emailNotificationsEnabled: true } },
  } } } });
  const { user, type, payload } = row.notification;
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!user.emailNotificationsEnabled) return finish('SKIPPED', 'email-disabled');
  if (!user.email || user.deletedAt || !SMTP_HOST || !SMTP_FROM) return finish('SKIPPED');
  const transport = createTransport({
    host: SMTP_HOST, port: Number(SMTP_PORT ?? 587), secure: SMTP_SECURE === 'true',
    ...(SMTP_USER && SMTP_PASSWORD ? { auth: { user: SMTP_USER, pass: SMTP_PASSWORD } } : {}),
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 20_000,
  });
  try {
    const { title, body } = notificationText(type, payload);
    await transport.sendMail({ from: SMTP_FROM, to: user.email, subject: title, text: body,
      messageId: `<notification-${row.notification.id}@gift.local>` });
  } catch {
    if (delivery.attempts >= maxAttempts) return finish('FAILED', 'smtp-failed');
    return prisma.notificationDelivery.updateMany({ where, data: {
      lastError: 'smtp-failed', nextAttemptAt: new Date(Date.now() + 60_000 * 2 ** (delivery.attempts - 1)),
    } });
  } finally {
    transport.close();
  }
  await finish('SENT');
}
