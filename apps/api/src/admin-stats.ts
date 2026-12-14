import { BadRequestException, Controller, Get, Header, Headers, Query, Req } from '@nestjs/common';
import { checkWriteHeader, requireAdmin } from './admin';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

type AdminRequest = Parameters<typeof requireAdmin>[0];

const validRange = ['day', 'week', 'month'] as const;

function parseRange(value: unknown) {
  if (value === undefined) return 'month';
  if (typeof value !== 'string' || !validRange.includes(value as any)) throw new BadRequestException('بازه زمانی معتبر نیست.');
  return value;
}

function rangeBounds(range: string) {
  const now = new Date();
  const start = new Date(now);
  if (range === 'day') start.setDate(now.getDate() - 1);
  if (range === 'week') start.setDate(now.getDate() - 7);
  if (range === 'month') start.setMonth(now.getMonth() - 1);
  return { start, end: now };
}

@Controller('admin/stats')
@RequiresSession()
export class AdminStatsController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async stats(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string, @Query('range') range?: string) {
    await requireAdmin(request);
    if (marker !== undefined) checkWriteHeader(marker);
    const r = parseRange(range);
    const { start, end } = rangeBounds(r);

    const [
      users, newUsers, celebrations, newCelebrations, contributions, payments, refunds, reports, notifications, media, paidTotals,
    ] = await Promise.all([
      prisma.user.aggregate({ _count: { id: true } }),
      prisma.user.aggregate({ where: { createdAt: { gte: start, lte: end } }, _count: { id: true } }),
      prisma.celebration.aggregate({ _count: { id: true } }),
      prisma.celebration.aggregate({ where: { createdAt: { gte: start, lte: end } }, _count: { id: true } }),
      prisma.contribution.aggregate({ _count: { id: true } }),
      prisma.payment.aggregate({ _sum: { amount: true }, _count: { id: true } }),
      prisma.refund.aggregate({ _count: { id: true } }),
      prisma.moderationReport.aggregate({ _count: { id: true } }),
      prisma.notification.aggregate({ _count: { id: true } }),
      prisma.mediaAsset.aggregate({ _count: { id: true } }),
      prisma.payment.groupBy({ by: ['currency'], where: { status: 'SUCCEEDED' }, _sum: { amount: true } }),
    ]);

    const blockedUsers = await prisma.user.count({ where: { blockedAt: { not: null } } });
    const suspendedCelebrations = await prisma.celebration.count({ where: { status: 'SUSPENDED' } });
    const pendingReports = await prisma.moderationReport.count({ where: { status: 'PENDING' } });
    const pendingRefunds = await prisma.refund.count({ where: { status: 'REQUESTED' } });

    const duration = end.getTime() - start.getTime() + 1;
    const activity = await Promise.all(Array.from({ length: 7 }, async (_, index) => {
      const from = new Date(start.getTime() + Math.floor(duration * index / 7));
      const until = new Date(start.getTime() + Math.floor(duration * (index + 1) / 7));
      const where = { createdAt: { gte: from, lt: until } };
      const [users, celebrations] = await Promise.all([
        prisma.user.count({ where }),
        prisma.celebration.count({ where }),
      ]);
      return { from: from.toISOString(), users, celebrations };
    }));

    return {
      activity,
      range: r,
      period: { start: start.toISOString(), end: end.toISOString() },
      users: {
        total: users._count.id,
        new: newUsers._count.id,
        blocked: blockedUsers,
      },
      celebrations: {
        total: celebrations._count.id,
        new: newCelebrations._count.id,
        suspended: suspendedCelebrations,
      },
      finances: {
        contributions: contributions._count.id,
        payments: payments._count.id,
        paymentAmount: (payments._sum.amount ?? 0n).toString(),
        paidTotals: paidTotals.map(row => ({ currency: row.currency, amount: (row._sum.amount ?? 0n).toString() })),
        refunds: refunds._count.id,
        pendingRefunds,
      },
      content: {
        reports: reports._count.id,
        pendingReports,
        notifications: notifications._count.id,
        media: media._count.id,
      },
    };
  }
}
