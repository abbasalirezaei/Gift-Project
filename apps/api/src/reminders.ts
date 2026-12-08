import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { Occasion } from '@prisma/client';
import { requireUser } from './auth';
import { managedCelebrationScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { giftTransaction } from './gift-transaction';

const missing = () => new NotFoundException('یادآوری در دسترس نیست.');
const conflict = () => new ConflictException('یادآوری تغییر کرده یا ارسال شده است.');
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const fields = { id: true, occasion: true, recipientName: true, remindAt: true, status: true, updatedAt: true } as const;
type Input = { occasion?: unknown; recipientName?: unknown; remindAt?: unknown };

function parse(input: Input | undefined) {
  const occasion = Object.values(Occasion).find(item => item === input?.occasion);
  const recipientName = typeof input?.recipientName === 'string' ? input.recipientName.trim() : '';
  const date = typeof input?.remindAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(input.remindAt)
    ? new Date(input.remindAt) : null;
  if (!occasion || !recipientName || recipientName.length > 100 || !date || !Number.isFinite(date.getTime()) || date.toISOString() !== input?.remindAt) {
    throw new BadRequestException('نام، مناسبت یا زمان یادآوری معتبر نیست.');
  }
  return { occasion, recipientName, remindAt: date };
}

@Controller('reminders')
@RequiresSession()
export class RemindersController {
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
    if (typeof input.requestId !== 'string' || !uuid.test(input.requestId) ||
        (input.celebrationSlug !== undefined && (typeof input.celebrationSlug !== 'string' || !input.celebrationSlug))) {
      throw new BadRequestException('شناسهٔ یادآوری معتبر نیست.');
    }
    const id = input.requestId.toLowerCase();
    return giftTransaction(async tx => {
      const celebration = typeof input.celebrationSlug === 'string' ? await tx.celebration.findFirst({
        where: managedCelebrationScope(input.celebrationSlug, user.id), select: { id: true },
      }) : null;
      if (input.celebrationSlug && !celebration) throw missing();
      const previous = await tx.occasionReminder.findUnique({ where: { id }, select: { ...fields, userId: true, celebrationId: true } });
      if (previous) {
        const { userId, celebrationId, ...reminder } = previous;
        if (userId !== user.id || celebrationId !== (celebration?.id ?? null) || reminder.recipientName !== data.recipientName ||
            reminder.occasion !== data.occasion || +reminder.remindAt !== +data.remindAt) throw conflict();
        return reminder;
      }
      if (data.remindAt <= new Date()) throw new BadRequestException('زمان یادآوری باید در آینده باشد.');
      return tx.occasionReminder.create({ data: { id, userId: user.id, celebrationId: celebration?.id, ...data }, select: fields });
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
    if ('remindAt' in data && data.remindAt && data.remindAt <= new Date()) throw new BadRequestException('زمان یادآوری باید در آینده باشد.');
    const [item] = await prisma.occasionReminder.updateManyAndReturn({
      where: { id, userId: user.id, updatedAt: version, status: 'SCHEDULED' }, data, select: fields,
    });
    if (!item) {
      const current = await prisma.occasionReminder.findFirst({ where: { id, userId: user.id }, select: fields });
      if (!current) throw missing();
      if (input.action === 'cancel' && current.status === 'CANCELLED') return current;
      throw conflict();
    }
    return item;
  }
}
