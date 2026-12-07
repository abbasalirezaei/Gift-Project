import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Post, Query, Req } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireUser } from './auth';
import { managedCelebrationScope, managementMembership, ownedCelebrationScope, publicMessageScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { countCelebrationViews } from './celebration-views';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const unavailable = () => new NotFoundException('جشن یا پیام در دسترس نیست.');
const statuses = ['PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED'] as const;
const types = ['FINANCIAL', 'MESSAGE_ONLY'] as const;
const settingFields = {
  messageOnlyEnabled: true, guestMessagesEnabled: true, requireName: true, requireEmail: true, requireAccount: true,
  anonymousEnabled: true, privateMessagesEnabled: true, showAmounts: true, showTotal: true,
} as const;

@Controller('owner/celebrations/:slug')
@RequiresSession()
export class CelebrationManagementController {
  @Get('activity')
  async activity(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const { id } = await requireUser(request);
    const celebration = { slug, ...managementMembership(id) };
    const record = await prisma.celebration.findFirst({ where: celebration, select: { title: true, createdAt: true, archivedAt: true } });
    if (!record) throw unavailable();
    const [contributions, messages, invites, links] = await Promise.all([
      prisma.contribution.findMany({ where: { celebration }, take: 30, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true, createdAt: true, type: true } }),
      prisma.contributionMessage.findMany({ where: { contribution: { celebration }, removedByHostAt: { not: null } },
        take: 30, orderBy: [{ removedByHostAt: 'desc' }, { id: 'desc' }], select: { id: true, removedByHostAt: true } }),
      prisma.invitation.findMany({ where: { celebration, acceptedAt: { not: null } }, take: 30,
        orderBy: [{ acceptedAt: 'desc' }, { id: 'desc' }], select: { id: true, acceptedAt: true } }),
      prisma.celebrationShareLink.findMany({ where: { celebration }, take: 30,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, createdAt: true, revokedAt: true } }),
    ]);
    const events = [{ id: 'creation', type: 'CREATED', at: record.createdAt }];
    if (record.archivedAt) events.push({ id: 'archive', type: 'ARCHIVED', at: record.archivedAt });
    for (const item of contributions) events.push({ id: item.id, type: item.type, at: item.createdAt });
    for (const item of messages) if (item.removedByHostAt) events.push({ id: item.id, type: 'MESSAGE_REMOVED', at: item.removedByHostAt });
    for (const item of invites) if (item.acceptedAt) events.push({ id: item.id, type: 'INVITE_ACCEPTED', at: item.acceptedAt });
    for (const item of links) {
      events.push({ id: `share-${item.id}`, type: 'SHARE_CREATED', at: item.createdAt });
      if (item.revokedAt) events.push({ id: `revoke-${item.id}`, type: 'SHARE_REVOKED', at: item.revokedAt });
    }
    return { title: record.title, events: events.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 30) };
  }

  @Get('analytics')
  async analytics(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const { id } = await requireUser(request);
    const celebration = { slug, ...managementMembership(id) };
    const record = await prisma.celebration.findFirst({ where: celebration, select: { id: true, title: true, currency: true } });
    if (!record) throw unavailable();
    const [contributions, messages, participants, views] = await Promise.all([
      prisma.contribution.groupBy({ by: ['type', 'status'], where: { celebration }, _count: { _all: true }, _sum: { amount: true } }),
      prisma.contributionMessage.groupBy({ by: ['visibility', 'hiddenByHost'], where: {
        contribution: { celebration, status: 'CONFIRMED' }, removedByHostAt: null, moderationStatus: 'VISIBLE',
      }, _count: { _all: true } }),
      prisma.celebrationMember.count({ where: { celebration, user: { deletedAt: null } } }),
      countCelebrationViews(record.id),
    ]);
    return { title: record.title, currency: record.currency, participants, views, contributions: contributions.map(row => ({
      type: row.type, status: row.status, count: row._count._all, amount: row._sum.amount?.toString() ?? null,
    })), messages: messages.map(row => ({ visibility: row.visibility, hidden: row.hiddenByHost, count: row._count._all })) };
  }

  @Get('settings')
  async settings(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const { id } = await requireUser(request);
    const record = await prisma.celebration.findFirst({
      where: ownedCelebrationScope(slug, id), select: { title: true, status: true, settings: { select: settingFields } },
    });
    if (!record) throw unavailable();
    return record;
  }

  @Post('settings')
  async saveSettings(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Body() input: unknown) {
    const { id } = await requireUser(request);
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new BadRequestException('تنظیمات معتبر نیست.');
    const entries = Object.entries(input);
    if (entries.length !== Object.keys(settingFields).length ||
        entries.some(([name, value]) => !Object.hasOwn(settingFields, name) || typeof value !== 'boolean')) {
      throw new BadRequestException('تنظیمات معتبر نیست.');
    }
    const settings = input as Record<keyof typeof settingFields, boolean>;
    const scope = { ...ownedCelebrationScope(slug, id), status: { not: 'CLOSED' as const } };
    const record = await prisma.celebration.findFirst({ where: scope, select: { id: true } });
    if (!record) throw unavailable();
    try {
      await prisma.celebration.update({ where: { id: record.id, AND: [scope] }, data: {
        settings: { upsert: { update: settings, create: { ...settings, financialEnabled: false } } },
      } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') throw unavailable();
      throw error;
    }
    return { ok: true };
  }

  @Get('media')
  async media(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Query('cursor') cursor?: string) {
    const { id } = await requireUser(request);
    const celebration = { slug, ...managementMembership(id) };
    const record = await prisma.celebration.findFirst({ where: celebration, select: { title: true, status: true } });
    if (!record) throw unavailable();
    const where: Prisma.MediaAssetWhereInput = { status: 'READY', deletedAt: null, OR: [
      { celebrationCovers: { some: celebration } },
      { messages: { some: { removedByHostAt: null, moderationStatus: 'VISIBLE', contribution: { status: 'CONFIRMED', celebration } } } },
    ] };
    if (cursor && (!uuid.test(cursor) || !await prisma.mediaAsset.findFirst({ where: { ...where, id: cursor }, select: { id: true } }))) {
      throw new BadRequestException('صفحهٔ رسانه‌ها معتبر نیست.');
    }
    const rows = await prisma.mediaAsset.findMany({
      where, take: 25, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: { id: true, createdAt: true },
    });
    return { ...record, items: rows.slice(0, 24), nextCursor: rows.length > 24 ? rows[23].id : null };
  }

  @Post('media/:id/detach')
  async detachMedia(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Param('id') mediaId: string, @Body() input: { confirmed?: unknown }) {
    const { id } = await requireUser(request);
    if (!uuid.test(mediaId)) throw unavailable();
    if (input?.confirmed !== true) throw new BadRequestException('برداشتن تصویر را تأیید کنید.');
    const scope = managedCelebrationScope(slug, id);
    await prisma.$transaction(async tx => {
      const celebration = await tx.celebration.findFirst({ where: scope, select: { id: true } });
      if (!celebration) throw unavailable();
      await tx.celebration.updateMany({ where: { ...scope, coverId: mediaId }, data: { coverId: null } });
      await tx.contributionMessage.updateMany({ where: { mediaId, contribution: { celebration: scope } }, data: { mediaId: null } });
    });
    return { ok: true };
  }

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
