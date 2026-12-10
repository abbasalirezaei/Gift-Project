import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { Occasion, type Prisma } from '@prisma/client';
import { normalizeEmail, requireUser, throttle } from './auth';
import { managedCelebrationScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { giftTransaction } from './gift-transaction';
import { transferWallet, type WalletInput } from './wallet';
import { annualDay } from './annual-occasion';
import { assertOccasionAttachment, shareableOccasionAttachment } from './occasion-attachment';
import { displayModeField, withDisplayMode } from './celebration-presentation';

const missing = () => new NotFoundException('یادآوری در دسترس نیست.');
const conflict = () => new ConflictException('یادآوری تغییر کرده یا ارسال شده است.');
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const fields = { id: true, occasion: true, recipientName: true, remindAt: true, status: true, updatedAt: true,
  recipientEmail: true, recipientMessage: true, annualDay: true, attachedCelebrationId: true } as const;
type Input = { occasion?: unknown; recipientName?: unknown; remindAt?: unknown; recipientEmail?: unknown; recipientMessage?: unknown;
  alerts?: unknown; gift?: WalletInput; annual?: unknown; attachedCelebrationId?: unknown };

function parseAlerts(value: unknown, occasionAt: Date) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 10) throw new BadRequestException();
  const taken = new Set<number>();
  return value.map(row => {
    const dueAt = typeof row?.dueAt === 'string' ? new Date(row.dueAt) : new Date(NaN);
    if (!Number.isFinite(+dueAt) || dueAt.toISOString() !== row.dueAt || dueAt > occasionAt
      || +occasionAt - +dueAt > 366 * 86_400_000 || taken.has(+dueAt)
      || typeof row.inApp !== 'boolean' || typeof row.email !== 'boolean' || (!row.inApp && !row.email)) throw new BadRequestException();
    taken.add(+dueAt);
    return { dueAt, inApp: row.inApp, email: row.email };
  });
}

async function replaceAlerts(tx: Prisma.TransactionClient, reminderId: string, alerts: NonNullable<ReturnType<typeof parseAlerts>>,
  legacySent?: Date | null) {
  await tx.occasionAlert.deleteMany({ where: { reminderId, sentAt: null, dueAt: { notIn: alerts.map(alert => alert.dueAt) } } });
  await tx.occasionAlert.updateMany({ where: { reminderId, repeat: true, sentAt: { not: null }, dueAt: { notIn: alerts.map(alert => alert.dueAt) } },
    data: { repeat: false } });
  for (const alert of alerts) {
    const { dueAt, inApp, email } = alert;
    await tx.occasionAlert.upsert({ where: { reminderId_dueAt: { reminderId, dueAt } },
      update: { inApp, email, repeat: true }, create: { reminderId, ...alert, sentAt: legacySent && +legacySent === +dueAt ? new Date() : null } });
  }
}

function parse(input: Input | undefined) {
  const occasion = Object.values(Occasion).find(item => item === input?.occasion);
  const recipientName = typeof input?.recipientName === 'string' ? input.recipientName.trim() : '';
  const date = typeof input?.remindAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(input.remindAt)
    ? new Date(input.remindAt) : null;
  if (!occasion || !recipientName || recipientName.length > 100 || !date || !Number.isFinite(date.getTime()) || date.toISOString() !== input?.remindAt) {
    throw new BadRequestException('نام، مناسبت یا زمان یادآوری معتبر نیست.');
  }
  const email = input?.recipientEmail;
  const message = input?.recipientMessage;
  const attachment = input?.attachedCelebrationId;
  if (attachment != null && (typeof attachment !== 'string' || (attachment !== '' && !uuid.test(attachment)))) throw new BadRequestException();
  const attachedCelebrationId = attachment === undefined ? undefined : attachment?.toLowerCase() || null;
  if (attachedCelebrationId && (typeof email !== 'string' || !email.trim() || typeof message !== 'string' || !message.trim())) {
    throw new BadRequestException({ code: 'ATTACHMENT_REQUIRES_MESSAGE' });
  }
  if (email == null && message == null) return { occasion, recipientName, remindAt: date };
  const emptyEmail = email == null || (typeof email === 'string' && !email.trim());
  const emptyMessage = message == null || (typeof message === 'string' && !message.trim());
  if (emptyEmail && emptyMessage) return { occasion, recipientName, remindAt: date, recipientEmail: null, recipientMessage: null, attachedCelebrationId: null };
  if (typeof message !== 'string' || !message.trim() || message.length > 2000) throw new BadRequestException('متن پیام باید بین ۱ تا ۲۰۰۰ نویسه باشد.');
  return { occasion, recipientName, remindAt: date, recipientEmail: normalizeEmail(email), recipientMessage: message.trim(), attachedCelebrationId };
}

@Controller('reminders')
@RequiresSession()
export class RemindersController {
  @Get('attachments')
  @Header('Cache-Control', 'private, no-store')
  async attachments(@Req() request: Parameters<typeof requireUser>[0]) {
    const user = await requireUser(request);
    const rows = await prisma.celebration.findMany({
      where: shareableOccasionAttachment(user.id), orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      select: { id: true, title: true, slug: true, ...displayModeField },
    });
    return { items: rows.map(row => {
      const { id, title, slug, displayMode } = withDisplayMode(row);
      return { id, title, slug, displayMode };
    }) };
  }
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: Parameters<typeof requireUser>[0], @Query('after') after?: string) {
    const user = await requireUser(request);
    if (after !== undefined && (typeof after !== 'string' || !uuid.test(after))) throw new BadRequestException('صفحهٔ یادآوری‌ها معتبر نیست.');
    const rows = await prisma.occasionReminder.findMany({
      where: { userId: user.id, id: after ? { gt: after } : undefined }, orderBy: { id: 'asc' }, take: 31, select: fields,
    });
    return { items: rows.slice(0, 30), nextCursor: rows.length > 30 ? rows[29].id : null };
  }

  @Post()
  async create(@Req() request: Parameters<typeof requireUser>[0], @Body() input: Input & { requestId?: unknown; celebrationSlug?: unknown }) {
    const user = await requireUser(request);
    const data = parse(input);
    const alerts = parseAlerts(input?.alerts, data.remindAt);
    if (typeof input.requestId !== 'string' || !uuid.test(input.requestId) ||
        (input.celebrationSlug !== undefined && (typeof input.celebrationSlug !== 'string' || !input.celebrationSlug))) {
      throw new BadRequestException('شناسهٔ یادآوری معتبر نیست.');
    }
    const id = input.requestId.toLowerCase();
    if (data.recipientEmail) await throttle('occasion-email', user.id, 20);
    return giftTransaction(async tx => {
      const celebration = typeof input.celebrationSlug === 'string' ? await tx.celebration.findFirst({
        where: managedCelebrationScope(input.celebrationSlug, user.id), select: { id: true },
      }) : null;
      if (input.celebrationSlug && !celebration) throw missing();
      const previous = await tx.occasionReminder.findUnique({ where: { id }, select: { ...fields, userId: true, celebrationId: true } });
      if (previous) {
        const { userId, celebrationId, ...reminder } = previous;
        if (userId !== user.id || celebrationId !== (celebration?.id ?? null) || reminder.recipientName !== data.recipientName ||
            reminder.occasion !== data.occasion || +reminder.remindAt !== +data.remindAt ||
            reminder.recipientEmail !== (data.recipientEmail ?? null) ||
            reminder.recipientMessage !== (data.recipientMessage ?? null) ||
            reminder.attachedCelebrationId !== (data.attachedCelebrationId ?? null)) throw conflict();
        if (input.gift) {
          const giftId = input.gift.requestId;
          if (typeof giftId !== 'string' || !uuid.test(giftId)) throw conflict();
          const key = { senderId_requestId: { senderId: user.id, requestId: giftId.toLowerCase() } };
          if (!await tx.walletTransfer.findUnique({ where: key, select: { requestId: true } }) &&
              !await tx.pendingWalletGift.findUnique({ where: key, select: { requestId: true } })) throw conflict();
          const gift = await transferWallet(tx, user.id, input.gift);
          return { ...reminder, giftPending: gift.pending };
        }
        return reminder;
      }
      if (data.remindAt <= new Date()) throw new BadRequestException('زمان یادآوری باید در آینده باشد.');
      await assertOccasionAttachment(tx, user.id, data.attachedCelebrationId);
      const reminder = await tx.occasionReminder.create({
        data: { id, userId: user.id, celebrationId: celebration?.id, ...data, customAlerts: alerts !== undefined,
          annualDay: input.annual === true ? annualDay(data.remindAt) : null,
          ...(alerts?.length && { alerts: { create: alerts } }) }, select: fields,
      });
      const gift = input.gift && await transferWallet(tx, user.id, input.gift);
      return { ...reminder, ...(gift && { giftPending: gift.pending }) };
    }, true);
  }

  @Post(':id')
  async update(@Req() request: Parameters<typeof requireUser>[0], @Param('id', ParseUUIDPipe) id: string,
    @Body() input: Input & { action?: unknown; version?: unknown }) {
    const user = await requireUser(request);
    const version = typeof input?.version === 'string' ? new Date(input.version) : null;
    if (!version || !Number.isFinite(version.getTime()) || (input.action !== 'edit' && input.action !== 'cancel')) {
      throw new BadRequestException('درخواست یادآوری معتبر نیست.');
    }
    const data = input.action === 'edit' ? parse(input) : { status: 'CANCELLED' as const };
    if ('recipientEmail' in data && data.recipientEmail) await throttle('occasion-email', user.id, 20);
    if ('remindAt' in data && data.remindAt && data.remindAt <= new Date()) throw new BadRequestException('زمان یادآوری باید در آینده باشد.');
    const alerts = 'remindAt' in data && data.remindAt ? parseAlerts(input.alerts, data.remindAt) : undefined;
    return giftTransaction(async tx => {
      if ('attachedCelebrationId' in data) await assertOccasionAttachment(tx, user.id, data.attachedCelebrationId);
      const currentAnnual = input.annual === true ? await tx.occasionReminder.findFirst({
        where: { id, userId: user.id }, select: { annualDay: true, remindAt: true },
      }) : null;
      const [item] = await tx.occasionReminder.updateManyAndReturn({
        where: { id, userId: user.id, updatedAt: version, status: 'SCHEDULED' },
        data: { ...data, ...(alerts !== undefined && { customAlerts: true }),
          ...('remindAt' in data && data.remindAt && typeof input.annual === 'boolean' && {
            annualDay: input.annual ? currentAnnual && +currentAnnual.remindAt === +data.remindAt
              ? currentAnnual.annualDay ?? annualDay(data.remindAt) : annualDay(data.remindAt) : null,
          }) }, select: { ...fields, advanceNotifiedFor: true },
      });
      if (!item) {
        const current = await tx.occasionReminder.findFirst({ where: { id, userId: user.id }, select: fields });
        if (!current) throw missing();
        if (input.action === 'cancel' && current.status === 'CANCELLED') return current;
        throw conflict();
      }
      if (alerts !== undefined) {
        const legacySent = item.advanceNotifiedFor && +item.advanceNotifiedFor === +item.remindAt
          ? new Date(+item.remindAt - 2 * 86_400_000) : null;
        await replaceAlerts(tx, id, alerts, legacySent);
      }
      const gift = input.action === 'edit' && input.gift ? await transferWallet(tx, user.id, input.gift) : null;
      const { advanceNotifiedFor: _advance, ...result } = item;
      return { ...result, ...(gift && { giftPending: gift.pending }) };
    }, true);
  }
}
