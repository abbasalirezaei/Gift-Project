import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException,
  Get, Header, Headers, Param, ParseUUIDPipe, Post, Query, Req,
} from '@nestjs/common';
import { CelebrationStatus, ReportStatus, ReportType } from '@prisma/client';
import { requireUser } from './auth';
import { prisma } from './db';
import { giftTotalsByCelebration } from './gift-summary';
import { RequiresSession } from './features/auth/session.guard';

type SessionRequest = Parameters<typeof requireUser>[0];
const pageSize = 20;
const recentFirst = [{ createdAt: 'desc' }, { id: 'desc' }] as const;

export async function requireAdmin(request: SessionRequest) {
  const user = await requireUser(request);
  const ids = (process.env.ADMIN_USER_IDS ?? '').split(',').map((id) => id.trim().toLowerCase());
  if (!ids.includes(user.id.toLowerCase())) throw new ForbiddenException();
  return user;
}

function pageOffset(page: string | undefined) {
  if (page === undefined) return 0;
  if (!/^[1-9]\d{0,5}$/.test(page)) throw new BadRequestException();
  return (Number(page) - 1) * pageSize;
}

function pageResult<T>(rows: T[]) {
  return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

export function checkWriteHeader(marker: string | undefined) {
  if (marker !== '1') throw new ForbiddenException();
}

@Controller('admin')
@RequiresSession()
export class AdminController {
  @Get('audit-logs')
  @Header('Cache-Control', 'private, no-store')
  async auditLogs(@Req() request: SessionRequest, @Query('page') page?: string, @Query('action') action?: string, @Query('actor') actor?: string,
    @Query('start') start?: string, @Query('end') end?: string) {
    await requireAdmin(request);
    if (action !== undefined && (typeof action !== 'string' || !/^[A-Z_]{1,80}$/.test(action))) throw new BadRequestException();
    const name = typeof actor === 'string' ? actor.trim().slice(0, 100) : '';
    for (const bound of [start, end]) {
      if (bound !== undefined && (typeof bound !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(bound) ||
          !Number.isFinite(Date.parse(bound)) || new Date(bound).toISOString() !== bound)) throw new BadRequestException();
    }
    if (start && end && start >= end) throw new BadRequestException();
    return pageResult(await prisma.adminAuditLog.findMany({
      where: { action, createdAt: { gte: start, lt: end }, ...(name ? { actor: { displayName: { contains: name, mode: 'insensitive' } } } : {}) },
      skip: pageOffset(page), take: pageSize + 1, orderBy: [...recentFirst],
      select: { id: true, action: true, targetType: true, targetId: true, requestId: true, metadata: true, createdAt: true,
        actor: { select: { displayName: true } } },
    }));
  }

  @Get('access')
  @Header('Cache-Control', 'private, no-store')
  async access(@Req() request: SessionRequest) {
    await requireAdmin(request);
    return { allowed: true };
  }

  @Get('users')
  @Header('Cache-Control', 'private, no-store')
  async users(@Req() request: SessionRequest, @Query('page') page?: string,
    @Query('q') search?: string, @Query('status') status?: string) {
    await requireAdmin(request);
    if (status !== undefined && status !== 'ACTIVE' && status !== 'BLOCKED' && status !== 'DELETED') throw new BadRequestException();
    const q = typeof search === 'string' ? search.trim().slice(0, 120) : '';
    const skip = pageOffset(page);
    const [rows, active, blocked, deleted] = await Promise.all([
      prisma.user.findMany({
        where: {
          ...(q ? { OR: [{ displayName: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] } : {}),
          ...(status === 'ACTIVE' ? { deletedAt: null, blockedAt: null } : {}),
          ...(status === 'BLOCKED' ? { deletedAt: null, blockedAt: { not: null } } : {}),
          ...(status === 'DELETED' ? { deletedAt: { not: null } } : {}),
        },
        skip, take: pageSize + 1, orderBy: [...recentFirst],
        select: { id: true, displayName: true, email: true, createdAt: true, deletedAt: true, blockedAt: true },
      }),
      prisma.user.count({ where: { deletedAt: null, blockedAt: null } }),
      prisma.user.count({ where: { deletedAt: null, blockedAt: { not: null } } }),
      prisma.user.count({ where: { deletedAt: { not: null } } }),
    ]);
    return { ...pageResult(rows), counts: { total: active + blocked + deleted, active, blocked, deleted } };
  }

  @Get('reports')
  @Header('Cache-Control', 'private, no-store')
  async reports(@Req() request: SessionRequest, @Query('page') page?: string,
    @Query('status') statusFilter?: string, @Query('type') typeFilter?: string) {
    await requireAdmin(request);
    const status = Object.values(ReportStatus).find(value => value === statusFilter);
    const type = Object.values(ReportType).find(value => value === typeFilter);
    if ((statusFilter && !status) || (typeFilter && !type)) throw new BadRequestException();
    return pageResult(await prisma.moderationReport.findMany({
      where: { status, type },
      skip: pageOffset(page), take: pageSize + 1, orderBy: [...recentFirst],
      select: { id: true, type: true, status: true, details: true, createdAt: true,
        resolutionNote: true, reviewedAt: true, reviewer: { select: { displayName: true } },
        message: { select: { body: true } } },
    }));
  }

  @Post('reports/:id/status')
  async reviewReport(
    @Req() request: SessionRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string, @Body() body: { previous?: unknown; status?: unknown; resolutionNote?: unknown },
  ) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const previous = Object.values(ReportStatus).find((status) => status === body?.previous);
    const status = Object.values(ReportStatus).find((value) => value === body?.status);
    if (!previous || !status || previous === status) throw new BadRequestException();
    const note = typeof body.resolutionNote === 'string' ? body.resolutionNote.trim() : '';
    if (note.length > 2000) throw new BadRequestException();
    await prisma.$transaction(async (tx) => {
      const result = await tx.moderationReport.updateMany({
        where: { id, status: previous }, data: { status, reviewerId: actor.id, reviewedAt: new Date(), resolutionNote: note || null },
      });
      if (!result.count) throw new ConflictException();
      await tx.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'REPORT_STATUS_CHANGED', targetType: 'ModerationReport',
        targetId: id, metadata: { previous, status },
      } });
    });
    return { ok: true };
  }

  @Get('celebrations')
  @Header('Cache-Control', 'private, no-store')
  async celebrations(@Req() request: SessionRequest, @Query('page') page?: string,
    @Query('q') search?: string, @Query('status') statusFilter?: string) {
    await requireAdmin(request);
    const status = Object.values(CelebrationStatus).find(value => value === statusFilter);
    if (statusFilter !== undefined && !status) throw new BadRequestException();
    const q = typeof search === 'string' ? search.trim().slice(0, 120) : '';
    const skip = pageOffset(page);
    const [rows, counts] = await Promise.all([
      prisma.celebration.findMany({
        where: { status, ...(q ? { OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { slug: { contains: q, mode: 'insensitive' } },
          { members: { some: { role: 'OWNER', user: { displayName: { contains: q, mode: 'insensitive' } } } } },
        ] } : {}) },
        skip, take: pageSize + 1, orderBy: [...recentFirst],
        select: { id: true, title: true, slug: true, status: true, archivedAt: true, suspendedAt: true,
          occasion: true, cardTheme: true, createdAt: true, currency: true, goalAmount: true,
          settings: { select: { financialEnabled: true } },
          members: { where: { role: 'OWNER' }, orderBy: { userId: 'asc' }, take: 1, select: { user: { select: { displayName: true } } } },
        },
      }),
      prisma.celebration.groupBy({ by: ['status'], where: { archivedAt: null }, _count: { _all: true } }),
    ]);
    const { items, hasMore } = pageResult(rows);
    const totals = await giftTotalsByCelebration(items.filter(item => item.settings?.financialEnabled).map(item => item.id));
    return {
      items: items.map(({ goalAmount, settings, members, ...item }) => ({
        ...item, host: members[0]?.user.displayName ?? null, goalAmount: goalAmount?.toString() ?? null,
        collected: settings?.financialEnabled ? (totals.get(item.id) ?? 0n).toString() : null,
      })),
      hasMore,
      counts: { total: counts.reduce((total, row) => total + row._count._all, 0), ...Object.fromEntries(counts.map(row => [row.status, row._count._all])) },
    };
  }

  @Get('transactions')
  @Header('Cache-Control', 'private, no-store')
  async transactions(@Req() request: SessionRequest, @Query('page') page?: string, @Query('q') search?: string) {
    await requireAdmin(request);
    const q = typeof search === 'string' ? search.trim().slice(0, 120) : '';
    const identifiers = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(q) ? [{ id: q }, { paymentId: q }] : [];
    const [rows, amounts] = await Promise.all([prisma.paymentTransaction.findMany({
      where: q ? { OR: [...identifiers, { providerEventId: { contains: q, mode: "insensitive" } }, { provider: { contains: q, mode: "insensitive" } }, { payment: { contribution: { celebration: { title: { contains: q, mode: "insensitive" } } } } }] } : undefined,
      skip: pageOffset(page), take: pageSize + 1, orderBy: [...recentFirst],
      select: { id: true, type: true, provider: true, createdAt: true, payment: {
        select: { id: true, status: true, amount: true, currency: true, contribution: {
          select: { celebration: { select: { title: true } } },
        } },
      } },
    }), prisma.payment.groupBy({ by: ['status', 'currency'], where: { status: { in: ['SUCCEEDED', 'PENDING', 'FAILED'] } }, _sum: { amount: true } })]);
    return { amounts: amounts.map(group => ({ status: group.status, currency: group.currency, amount: String(group._sum.amount ?? 0) })),
      ...pageResult(rows.map(({ payment, ...row }) => ({ ...row, payment: { ...payment, amount: payment.amount.toString() } }))) };
  }

  @Get('plans')
  @Header('Cache-Control', 'private, no-store')
  async plans(@Req() request: SessionRequest, @Query('page') page?: string) {
    await requireAdmin(request);
    const rows = await prisma.plan.findMany({
      skip: pageOffset(page), take: pageSize + 1, orderBy: { slug: 'asc' },
      select: { id: true, slug: true, name: true, price: true, currency: true, status: true, updatedAt: true },
    });
    return pageResult(rows.map(row => ({ ...row, price: row.price.toString() })));
  }

  @Post('plans/:id/price')
  async changePlanPrice(@Req() request: SessionRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string, @Body() body: { price?: unknown; currency?: unknown; version?: unknown }) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const { price, currency, version } = body ?? {};
    if (typeof price !== 'string' || !/^(0|[1-9]\d{0,14})$/.test(price) ||
        (currency !== 'IRR' && currency !== 'USD' && currency !== 'EUR') || typeof version !== 'string') throw new BadRequestException();
    const updatedAt = new Date(version);
    if (!Number.isFinite(updatedAt.getTime()) || updatedAt.toISOString() !== version) throw new BadRequestException();
    await prisma.$transaction(async tx => {
      const current = await tx.plan.findUnique({ where: { id, slug: 'premium' }, select: { price: true, currency: true, updatedAt: true } });
      if (!current || current.updatedAt.getTime() !== updatedAt.getTime()) throw new ConflictException();
      const { count } = await tx.plan.updateMany({ where: { id, updatedAt }, data: { price: BigInt(price), currency } });
      if (!count) throw new ConflictException();
      await tx.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'PLAN_PRICE_CHANGED', targetType: 'Plan', targetId: id,
        metadata: { previousPrice: current.price.toString(), previousCurrency: current.currency, price, currency },
      } });
    });
    return { ok: true };
  }

  @Post('celebrations/:id/status')
  async setCelebrationStatus(@Req() request: SessionRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string, @Body() body: { previous?: unknown; suspendedAt?: unknown }) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const previous = Object.values(CelebrationStatus).find(value => value === body?.previous);
    if (!previous || previous === 'CLOSED') throw new BadRequestException();
    await prisma.$transaction(async tx => {
      const row = await tx.celebration.findFirst({
        where: { id, status: previous, archivedAt: null },
        select: { suspendedAt: true, suspendedFrom: true, expiresAt: true },
      });
      if (!row) throw new ConflictException();
      const restoring = previous === 'SUSPENDED';
      if (restoring && (!row.suspendedFrom || !row.suspendedAt || row.suspendedAt.toISOString() !== body.suspendedAt)) {
        throw new ConflictException();
      }
      const expired = restoring && row.suspendedFrom !== 'DRAFT' && row.expiresAt !== null && row.expiresAt <= new Date();
      const status = restoring ? (expired ? 'CLOSED' : row.suspendedFrom!) : 'SUSPENDED';
      const { count } = await tx.celebration.updateMany({
        where: { id, status: previous, suspendedAt: row.suspendedAt, archivedAt: null },
        data: { status, suspendedAt: restoring ? null : new Date(), suspendedFrom: restoring ? null : previous,
          ...(expired ? { visibility: 'PRIVATE' } : {}) },
      });
      if (!count) throw new ConflictException();
      if (expired) {
        await tx.scheduledDelivery.updateMany({
          where: { celebrationId: id, status: 'SCHEDULED' }, data: { status: 'CANCELLED', recipientTokenHash: null },
        });
        await tx.occasionReminder.updateMany({ where: { celebrationId: id, status: 'SCHEDULED' }, data: { status: 'CANCELLED' } });
      }
      await tx.adminAuditLog.create({ data: {
        actorId: actor.id, action: restoring ? 'CELEBRATION_RESTORED' : 'CELEBRATION_SUSPENDED',
        targetType: 'Celebration', targetId: id, metadata: { previous, status },
      } });
    });
    return { ok: true };
  }

  @Post('users/:id/name')
  async renameUser(
    @Req() request: SessionRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { displayName?: unknown; previous?: unknown },
  ) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const name = typeof body?.displayName === 'string' ? body.displayName.trim() : '';
    if (!name || name.length > 100 || typeof body?.previous !== 'string') throw new BadRequestException();
    const previous = body.previous;
    await prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({ where: { id, deletedAt: null, displayName: previous }, data: { displayName: name } });
      if (!result.count) throw new ConflictException();
      await tx.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'USER_DISPLAY_NAME_CHANGED', targetType: 'User', targetId: id,
      } });
    });
    return { ok: true };
  }

  @Post('users/:id/status')
  async setUserStatus(
    @Req() request: SessionRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string, @Body() body: { blocked?: unknown; previous?: unknown },
  ) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const blocked = body?.blocked;
    const previous = body?.previous;
    if (typeof blocked !== 'boolean' || (previous !== null && typeof previous !== 'string')) throw new BadRequestException();
    const previousDate = previous === null ? null : new Date(previous);
    if (previousDate && (!Number.isFinite(previousDate.getTime()) || previousDate.toISOString() !== previous)) throw new BadRequestException();
    if (blocked === Boolean(previousDate)) throw new BadRequestException();
    if (id.toLowerCase() === actor.id.toLowerCase()) throw new ForbiddenException();
    await prisma.$transaction(async tx => {
      const { count } = await tx.user.updateMany({
        where: { id, deletedAt: null, blockedAt: previousDate },
        data: { blockedAt: blocked ? new Date() : null },
      });
      if (!count) throw new ConflictException();
      if (blocked) await tx.authSession.deleteMany({ where: { userId: id } });
      await tx.adminAuditLog.create({ data: {
        actorId: actor.id, action: blocked ? 'USER_BLOCKED' : 'USER_REACTIVATED', targetType: 'User', targetId: id,
      } });
    });
    return { ok: true };
  }
}
