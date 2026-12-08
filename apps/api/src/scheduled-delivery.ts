import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { requireUser } from './auth';
import { ownedCelebrationScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { giftTransaction } from './gift-transaction';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const fields = { status: true, scheduledFor: true, deliveredAt: true, idempotencyKey: true } as const;
const unavailable = () => new NotFoundException('تحویل جشن در دسترس نیست.');
const changed = () => new ConflictException('زمان یا وضعیت تحویل تغییر کرده است. صفحه را دوباره بارگیری کنید.');

@Controller('owner/celebrations/:slug/delivery')
@RequiresSession()
export class ScheduledDeliveryController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async read(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    const celebration = await prisma.celebration.findFirst({
      where: ownedCelebrationScope(slug, user.id), select: { scheduledDelivery: { select: fields } },
    });
    if (!celebration) throw unavailable();
    return { delivery: celebration.scheduledDelivery };
  }

  @Post()
  @Header('Cache-Control', 'private, no-store')
  async save(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() input: { requestId?: unknown; previous?: unknown; action?: unknown; scheduledFor?: unknown }) {
    const user = await requireUser(request);
    const { requestId, previous, action, scheduledFor } = input ?? {};
    if (typeof requestId !== 'string' || !uuid.test(requestId) ||
        (previous !== null && (typeof previous !== 'string' || !uuid.test(previous))) ||
        (action !== 'schedule' && action !== 'send' && action !== 'cancel')) {
      throw new BadRequestException('درخواست تحویل معتبر نیست.');
    }
    const time = typeof scheduledFor === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(scheduledFor)
      ? new Date(scheduledFor) : null;
    if (action === 'schedule' && (!time || !Number.isFinite(time.getTime()))) throw new BadRequestException('زمان تحویل معتبر نیست.');
    const key = requestId.toLowerCase();
    return giftTransaction(async tx => {
      const celebration = await tx.celebration.findFirst({
        where: ownedCelebrationScope(slug, user.id),
        select: { id: true, status: true, archivedAt: true, expiresAt: true, scheduledDelivery: { select: fields } },
      });
      if (!celebration) throw unavailable();
      const current = celebration.scheduledDelivery;
      if (current?.idempotencyKey === key) {
        if ((action === 'cancel') !== (current.status === 'CANCELLED') ||
            (action === 'schedule' && current.scheduledFor.getTime() !== time?.getTime())) throw changed();
        return { delivery: current };
      }
      if ((current?.idempotencyKey ?? null) !== previous || current?.status === 'PROCESSING' || current?.status === 'SENT') throw changed();
      const now = new Date();
      const target = action === 'schedule' ? time! : now;
      if (action === 'cancel') {
        if (!current || current.status === 'CANCELLED') throw changed();
      } else if (celebration.status !== 'ACTIVE' || celebration.archivedAt ||
          (action === 'schedule' && target <= now) || (celebration.expiresAt && target >= celebration.expiresAt)) {
        throw new ConflictException('تحویل به جشن فعال و زمان معتبر نیاز دارد.');
      }
      const data = { idempotencyKey: key, scheduledFor: action === 'cancel' ? current!.scheduledFor : target,
        status: action === 'cancel' ? 'CANCELLED' as const : 'SCHEDULED' as const, attempts: 0, lastError: null,
        ...(action === 'cancel' ? { recipientTokenHash: null } : {}) };
      const delivery = await tx.scheduledDelivery.upsert({
        where: { celebrationId: celebration.id }, create: { celebrationId: celebration.id, ...data },
        update: data, select: fields,
      });
      return { delivery };
    }, true);
  }
}
