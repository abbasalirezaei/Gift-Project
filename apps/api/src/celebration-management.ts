import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Post, Query, Req } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireUser } from './auth';
import { managedCelebrationScope, managementMembership, publicMessageScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const unavailable = () => new NotFoundException('جشن یا پیام در دسترس نیست.');
const statuses = ['PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED'] as const;
const types = ['FINANCIAL', 'MESSAGE_ONLY'] as const;

@Controller('owner/celebrations/:slug')
@RequiresSession()
export class CelebrationManagementController {
  @Get('participants')
  async participants(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const { id } = await requireUser(request);
    const record = await prisma.celebration.findFirst({
      where: { slug, ...managementMembership(id) },
      select: { title: true, status: true, members: { where: { user: { deletedAt: null } },
        orderBy: [{ role: 'asc' }, { userId: 'asc' }],
        select: { role: true, user: { select: { id: true, displayName: true } } },
      } },
    });
    if (!record) throw unavailable();
    return { title: record.title, status: record.status, owner: record.members.some(member => member.role === 'OWNER' && member.user.id === id),
      participants: record.members.map(({ role, user }) => ({ role, ...user })) };
  }

  @Get('moderation')
  async messages(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Query('cursor') cursor?: string) {
    const { id } = await requireUser(request);
    const celebration = { slug, ...managementMembership(id) };
    const record = await prisma.celebration.findFirst({ where: celebration, select: { title: true, status: true } });
    if (!record) throw unavailable();
    const where: Prisma.ContributionWhereInput = { celebration, status: 'CONFIRMED', message: { isNot: null } };
    await validateCursor(where, cursor);
    const rows = await prisma.contribution.findMany({
      where, take: 25, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], ...pageCursor(cursor),
      select: { id: true, anonymous: true, guestName: true, createdAt: true, message: { select: {
        body: true, visibility: true, moderationStatus: true, hiddenByHost: true, pinnedAt: true, removedByHostAt: true,
      } } },
    });
    const items = rows.slice(0, 24).flatMap(({ id, anonymous, guestName, createdAt, message }) => {
      if (!message) return [];
      const { body, ...metadata } = message;
      return [{ id, author: anonymous ? 'ناشناس' : guestName || 'همراه جشن', createdAt, ...metadata,
        body: !message.removedByHostAt && message.moderationStatus === 'VISIBLE' ? body : null }];
    });
    return { ...record, items, nextCursor: rows.length > 24 ? rows[23].id : null };
  }

  @Post('moderation/:id')
  async moderate(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Param('id') contributionId: string, @Body() input: { action?: unknown; confirmed?: unknown }) {
    const { id } = await requireUser(request);
    const action = input?.action;
    if (!uuid.test(contributionId)) throw unavailable();
    enterAction(action);
    if (action === 'remove' && input.confirmed !== true) throw new BadRequestException('حذف پیام را تأیید کنید.');
    const scope = managedCelebrationScope(slug, id);
    if (!await prisma.celebration.findFirst({ where: scope, select: { id: true } })) throw unavailable();
    const where: Prisma.ContributionMessageWhereInput = { contributionId, removedByHostAt: null,
      moderationStatus: 'VISIBLE', contribution: { celebration: scope, status: 'CONFIRMED' } };
    if (action === 'pin') Object.assign(where, publicMessageScope);
    const data: Prisma.ContributionMessageUpdateManyMutationInput = action === 'remove' ? { removedByHostAt: new Date(), pinnedAt: null }
      : action === 'hide' ? { hiddenByHost: true, pinnedAt: null }
      : action === 'restore' ? { hiddenByHost: false }
      : { pinnedAt: action === 'pin' ? new Date() : null };
    const result = await prisma.contributionMessage.updateMany({ where, data });
    if (!result.count) throw new ConflictException('پیام قابل تغییر نیست یا وضعیت آن تغییر کرده است.');
    return { ok: true };
  }

  @Get('contributions')
  async contributions(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Query('cursor') cursor?: string, @Query('type') type?: string, @Query('status') status?: string) {
    const { id } = await requireUser(request);
    const selectedType = types.find(value => value === type);
    const selectedStatus = statuses.find(value => value === status);
    if ((type && !selectedType) || (status && !selectedStatus)) throw new BadRequestException('فیلتر مشارکت معتبر نیست.');
    const celebration = { slug, ...managementMembership(id) };
    const record = await prisma.celebration.findFirst({ where: celebration, select: { title: true, currency: true } });
    if (!record) throw unavailable();
    const where: Prisma.ContributionWhereInput = { celebration, type: selectedType, status: selectedStatus };
    await validateCursor(where, cursor);
    const rows = await prisma.contribution.findMany({
      where, take: 25, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], ...pageCursor(cursor),
      select: { id: true, type: true, status: true, amount: true, anonymous: true, guestName: true, createdAt: true },
    });
    const items = rows.slice(0, 24).map(({ guestName, anonymous, amount, ...item }) => ({
      ...item, amount: amount?.toString() ?? null, author: anonymous ? 'ناشناس' : guestName || 'همراه جشن',
    }));
    return { ...record, items, nextCursor: rows.length > 24 ? rows[23].id : null };
  }
}

function enterAction(value: unknown): asserts value is 'hide' | 'restore' | 'remove' | 'pin' | 'unpin' {
  if (value !== 'hide' && value !== 'restore' && value !== 'remove' && value !== 'pin' && value !== 'unpin') {
    throw new BadRequestException('عملیات پیام معتبر نیست.');
  }
}

function pageCursor(cursor?: string): Pick<Prisma.ContributionFindManyArgs, 'cursor' | 'skip'> {
  return cursor ? { cursor: { id: cursor }, skip: 1 } : {};
}

async function validateCursor(where: Prisma.ContributionWhereInput, cursor?: string) {
  if (cursor && (!uuid.test(cursor) || !await prisma.contribution.findFirst({ where: { ...where, id: cursor }, select: { id: true } }))) {
    throw new BadRequestException('صفحهٔ فهرست معتبر نیست.');
  }
}
