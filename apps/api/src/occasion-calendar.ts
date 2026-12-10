import { BadRequestException, Controller, Get, Header, Query, Req } from '@nestjs/common';
import { requireUser } from './auth';
import { managementMembership } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

const limit = 100;
const pageSize = 25;
const day = 86_400_000;
type Kind = 'DELIVERY' | 'REMINDER';
type Cursor = { at: Date; id: string; kind: Kind };

function utc(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return date.toISOString().replace(/\.000Z$/, 'Z') === value.replace(/\.000Z$/, 'Z') ? date : null;
}

@Controller('calendar')
@RequiresSession()
export class OccasionCalendarController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: Parameters<typeof requireUser>[0], @Query('from') from?: string, @Query('until') until?: string) {
    const user = await requireUser(request);
    const start = utc(from);
    const end = utc(until);
    if (!start || !end || end <= start || +end - +start > 45 * day) throw new BadRequestException('بازهٔ تقویم معتبر نیست.');
    const items = await this.events(user.id, limit + 1, { gte: start, lt: end });
    return { items: items.slice(0, limit), truncated: items.length > limit };
  }

  @Get('agenda')
  @Header('Cache-Control', 'private, no-store')
  async agenda(@Req() request: Parameters<typeof requireUser>[0], @Query('after') after?: string) {
    const user = await requireUser(request);
    let cursor: Cursor | undefined;
    if (after !== undefined) {
      const [timestamp, id, kind, extra] = typeof after === 'string' ? after.split('|') : [];
      const at = utc(timestamp);
      if (!at || !id || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(id)
        || (kind !== 'DELIVERY' && kind !== 'REMINDER') || extra !== undefined) throw new BadRequestException();
      cursor = { at, id, kind };
    }
    const rows = await this.events(user.id, pageSize + 1, undefined, cursor);
    const items = rows.slice(0, pageSize);
    const last = items.at(-1);
    return { items, nextCursor: rows.length > pageSize && last ? [last.at.toISOString(), last.id, last.kind].join('|') : null };
  }

  private async events(userId: string, take: number, date?: { gte: Date; lt: Date }, cursor?: Cursor) {
    const after = <Field extends 'remindAt' | 'scheduledFor'>(field: Field, kind: Kind) => cursor && [
      { [field]: { gt: cursor.at } },
      { [field]: cursor.at, id: kind > cursor.kind ? { gte: cursor.id } : { gt: cursor.id } },
    ];
    const [reminders, deliveries] = await Promise.all([
      prisma.occasionReminder.findMany({
        where: { userId, remindAt: date, OR: after('remindAt', 'REMINDER'), status: date ? { in: ['SCHEDULED', 'SENT'] } : undefined },
        orderBy: [{ remindAt: 'asc' }, { id: 'asc' }], take,
        select: { id: true, remindAt: true, recipientName: true, occasion: true, status: true, updatedAt: true,
          recipientEmail: !!date, recipientMessage: !!date, attachedCelebrationId: !!date, customAlerts: !!date, annualDay: true,
          alerts: date ? { where: { repeat: true }, orderBy: { dueAt: 'asc' }, select: { dueAt: true, inApp: true, email: true } } : false },
      }),
      prisma.scheduledDelivery.findMany({
        where: { scheduledFor: date, OR: after('scheduledFor', 'DELIVERY'), status: date ? { in: ['SCHEDULED', 'SENT'] } : undefined,
          celebration: { archivedAt: null, ...managementMembership(userId) } },
        orderBy: [{ scheduledFor: 'asc' }, { id: 'asc' }], take,
        select: { id: true, scheduledFor: true, status: true, celebration: { select: { title: true, occasion: true } } },
      }),
    ]);
    return [
      ...reminders.map(({ remindAt: at, recipientName: title, ...row }) => ({ ...row, kind: 'REMINDER', title, at })),
      ...deliveries.map(row => ({ id: row.id, kind: 'DELIVERY', ...row.celebration, at: row.scheduledFor, status: row.status })),
    ].sort((a, b) => +a.at - +b.at || a.id.localeCompare(b.id) || a.kind.localeCompare(b.kind));
  }
}
