import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Header, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { requireUser } from './auth';
import { managedCelebrationScope, publicCelebrationScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { giftTransaction } from './gift-transaction';

const pageSize = 30;
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const fields = { id: true, title: true, description: true, createdAt: true, updatedAt: true, authorId: true } as const;
const missing = () => new NotFoundException('پیشنهاد هدیه در دسترس نیست.');

export function giftOrganizer(slug: string, userId: string): Prisma.CelebrationWhereInput {
  return { ...managedCelebrationScope(slug, userId), archivedAt: null };
}

export function giftParticipant(slug: string, userId: string): Prisma.CelebrationWhereInput {
  return { slug, archivedAt: null, OR: [
    { ...publicCelebrationScope(slug) },
    { status: 'ACTIVE', members: { some: { userId } }, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    giftOrganizer(slug, userId),
  ] };
}

function readInput(input: { title?: unknown; description?: unknown } | undefined, partial: boolean) {
  const { title, description } = input ?? {};
  const validTitle = typeof title === 'string' && title.trim().length > 0 && title.trim().length <= 120;
  const validDescription = description === null || (typeof description === 'string' && description.trim().length <= 1500);
  if ((!validTitle && (!partial || title !== undefined)) ||
      (!validDescription && description !== undefined) || (partial && title === undefined && description === undefined)) {
    throw new BadRequestException('عنوان یا توضیحات پیشنهاد معتبر نیست.');
  }
  return { title: validTitle ? title.trim() : undefined, description: validDescription ? description?.trim() || null : undefined };
}

function present({ authorId, ...suggestion }: Prisma.GiftSuggestionGetPayload<{ select: typeof fields }>, userId: string) {
  return { ...suggestion, mine: authorId === userId };
}

@Controller('celebrations/:slug/gift/suggestions')
@RequiresSession()
export class GiftSuggestionsController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Query('after') after?: string) {
    const user = await requireUser(request);
    if (after !== undefined && (typeof after !== 'string' || !uuid.test(after))) throw new BadRequestException();
    const celebration = await prisma.celebration.findFirst({ where: giftParticipant(slug, user.id), select: { id: true } });
    if (!celebration) throw missing();
    const items = await prisma.giftSuggestion.findMany({
      where: { celebrationId: celebration.id, celebration: giftParticipant(slug, user.id), removedAt: null, id: after ? { gt: after } : undefined },
      orderBy: { id: 'asc' }, take: pageSize + 1, select: fields,
    });
    return { items: items.slice(0, pageSize).map(item => present(item, user.id)), nextCursor: items.length > pageSize ? items[pageSize - 1].id : null };
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  async detail(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Param('id', ParseUUIDPipe) id: string) {
    const user = await requireUser(request);
    const item = await prisma.giftSuggestion.findFirst({ where: { id, removedAt: null, celebration: giftParticipant(slug, user.id) }, select: fields });
    if (!item) throw missing();
    return present(item, user.id);
  }

  @Post()
  async create(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() input: { requestId?: unknown; title?: unknown; description?: unknown }) {
    const user = await requireUser(request);
    if (typeof input?.requestId !== 'string' || !uuid.test(input.requestId)) throw new BadRequestException('شناسهٔ درخواست معتبر نیست.');
    const id = input.requestId.toLowerCase();
    const data = readInput(input, false);
    const item = await giftTransaction(async tx => {
      const celebration = await tx.celebration.findFirst({ where: giftParticipant(slug, user.id), select: { id: true } });
      if (!celebration) throw missing();
      const key = { id, celebrationId: celebration.id, authorId: user.id };
      await tx.giftSuggestion.createMany({ data: [{ ...key, ...data, title: data.title! }], skipDuplicates: true });
      const suggestion = await tx.giftSuggestion.findFirst({ where: { ...key, removedAt: null }, select: fields });
      if (!suggestion) throw new ConflictException('شناسهٔ درخواست قابل استفاده نیست.');
      return suggestion;
    });
    return present(item, user.id);
  }

  @Patch(':id')
  async edit(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Param('id', ParseUUIDPipe) id: string,
    @Body() input: { title?: unknown; description?: unknown }) {
    const user = await requireUser(request);
    const [item] = await giftTransaction(tx => tx.giftSuggestion.updateManyAndReturn({
      where: { id, removedAt: null, authorId: user.id, selectedFor: null, votes: { none: {} }, celebration: giftParticipant(slug, user.id) },
      data: readInput(input, true), select: fields,
    }));
    if (!item) throw missing();
    return present(item, user.id);
  }

  @Delete(':id')
  async remove(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Param('id', ParseUUIDPipe) id: string) {
    const user = await requireUser(request);
    const { count } = await giftTransaction(tx => tx.giftSuggestion.updateMany({
      where: { id, removedAt: null, selectedFor: null, OR: [
        { authorId: user.id, celebration: giftParticipant(slug, user.id) },
        { celebration: giftOrganizer(slug, user.id) },
      ] },
      data: { removedAt: new Date() },
    }));
    if (!count) throw missing();
    return { ok: true };
  }
}
