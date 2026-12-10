import { createTransport } from 'nodemailer';
import { notificationsQueue } from './background-queue';
import { prisma } from './db';
import { notificationText } from './notifications';
import { shareableOccasionAttachment } from './occasion-attachment';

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
  const row = await prisma.notificationDelivery.findUniqueOrThrow({ where: { id }, select: { recipientEmail: true, recipientMessage: true,
    attachedCelebrationId: true, notification: { select: {
    id: true, type: true, payload: true, userId: true, user: { select: { email: true, deletedAt: true, emailNotificationsEnabled: true, preferredLocale: true } },
  } } } });
  const { user, type, payload } = row.notification;
  const giftId = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload.giftRequestId : null;
  if (type === 'PAYMENT' && typeof giftId === 'string' && !await prisma.pendingWalletGift.findFirst({
    where: { senderId: row.notification.userId, requestId: giftId, claimedAt: null, refundedAt: null, expiresAt: { gt: now } },
    select: { requestId: true },
  })) return finish('SKIPPED');
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!row.recipientEmail && !user.emailNotificationsEnabled) return finish('SKIPPED', 'email-disabled');
  const to = row.recipientEmail ?? user.email;
  if (!to || user.deletedAt || !SMTP_HOST || !SMTP_FROM) return finish('SKIPPED');
  const transport = createTransport({
    host: SMTP_HOST, port: Number(SMTP_PORT ?? 587), secure: SMTP_SECURE === 'true',
    ...(SMTP_USER && SMTP_PASSWORD ? { auth: { user: SMTP_USER, pass: SMTP_PASSWORD } } : {}),
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 20_000,
  });
  try {
    const { title, body } = row.recipientMessage ? { title: giftId ? 'هدیه‌ای برای شما در هم‌هدیه' : 'پیام مناسبت از هم‌هدیه', body: row.recipientMessage }
      : notificationText(type, payload, user.preferredLocale);
    const attachment = row.attachedCelebrationId && row.recipientEmail && row.recipientMessage
      ? await prisma.celebration.findFirst({
        where: { ...shareableOccasionAttachment(row.notification.userId), id: row.attachedCelebrationId },
        select: { slug: true },
      }) : null;
    const url = attachment && new URL('/celebrations/' + encodeURIComponent(attachment.slug),
      process.env.WEB_ORIGIN ?? 'http://127.0.0.1:3000');
    const text = url ? body + '\n\n' + (user.preferredLocale === 'en-US' ? 'Open the card or board' : 'باز کردن کارت یا برد') + '\n' + url.href : body;
    await transport.sendMail({ from: SMTP_FROM, to, subject: title, text,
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
