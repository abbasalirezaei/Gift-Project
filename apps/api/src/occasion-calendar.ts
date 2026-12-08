import { BadRequestException, Controller, Get, Header, Query, Req } from '@nestjs/common';
import { requireUser } from './auth';
import { managementMembership } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

const limit = 100;
const day = 86_400_000;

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
    const date = { gte: start, lt: end };
    const [reminders, deliveries] = await Promise.all([
      prisma.occasionReminder.findMany({
        where: { userId: user.id, remindAt: date, status: { in: ['SCHEDULED', 'SENT'] } },
        orderBy: [{ remindAt: 'asc' }, { id: 'asc' }], take: limit + 1,
        select: { id: true, remindAt: true, recipientName: true, occasion: true, status: true },
      }),
      prisma.scheduledDelivery.findMany({
        where: { scheduledFor: date, status: { in: ['SCHEDULED', 'SENT'] }, celebration: { archivedAt: null, ...managementMembership(user.id) } },
        orderBy: [{ scheduledFor: 'asc' }, { id: 'asc' }], take: limit + 1,
        select: { id: true, scheduledFor: true, status: true, celebration: { select: { title: true, occasion: true } } },
      }),
    ]);
    const items = [
      ...reminders.map(row => ({ id: row.id, kind: 'REMINDER', title: row.recipientName, occasion: row.occasion, at: row.remindAt, status: row.status })),
      ...deliveries.map(row => ({ id: row.id, kind: 'DELIVERY', ...row.celebration, at: row.scheduledFor, status: row.status })),
    ].sort((a, b) => +a.at - +b.at || a.id.localeCompare(b.id) || a.kind.localeCompare(b.kind));
    return { items: items.slice(0, limit), truncated: items.length > limit };
  }
}
