import { BadRequestException, ConflictException, Controller, Delete, Get, Header, Headers, NotFoundException, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { checkWriteHeader, requireAdmin } from './admin';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

type AdminRequest = Parameters<typeof requireAdmin>[0];
const pageSize = 50;

function pageOffset(page: string | undefined) {
  if (page === undefined) return 0;
  if (!/^[1-9]\d{0,5}$/.test(page)) throw new BadRequestException();
  return (Number(page) - 1) * pageSize;
}

function pageResult<T>(rows: T[]) {
  return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

@Controller('admin/gifts')
@RequiresSession()
export class AdminGiftsController {
  @Get('suggestions')
  @Header('Cache-Control', 'private, no-store')
  async suggestions(@Req() request: AdminRequest, @Query('page') page?: string,
    @Query('celebration') celebrationId?: string, @Query('removed') removed?: string) {
    await requireAdmin(request);
    const onlyRemoved = removed === 'true';
    const [rows, active, hidden] = await Promise.all([prisma.giftSuggestion.findMany({
      where: { celebrationId, removedAt: onlyRemoved ? { not: null } : null },
      skip: pageOffset(page), take: pageSize + 1, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, celebrationId: true, authorId: true, title: true, description: true,
        createdAt: true, removedAt: true, author: { select: { id: true, displayName: true, email: true } },
        celebration: { select: { id: true, title: true, slug: true } }, votes: { select: { voterId: true } } },
    }), prisma.giftSuggestion.count({ where: { celebrationId, removedAt: null } }),
      prisma.giftSuggestion.count({ where: { celebrationId, removedAt: { not: null } } })]);
    return { ...pageResult(rows), counts: { active, hidden } };
  }

  @Post('suggestions/:id/restore')
  @Header('Cache-Control', 'private, no-store')
  async restoreSuggestion(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const suggestion = await prisma.giftSuggestion.findUnique({ where: { id } });
    if (!suggestion) throw new NotFoundException('پیشنهاد یافت نشد.');
    if (suggestion.removedAt === null) throw new ConflictException('پیشنهاد قبلاً فعال است.');
    await prisma.$transaction([
      prisma.giftSuggestion.update({ where: { id }, data: { removedAt: null } }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'GIFT_SUGGESTION_RESTORED', targetType: 'GiftSuggestion', targetId: id,
        metadata: { title: suggestion.title },
      } }),
    ]);
    return { ok: true };
  }

  @Delete('suggestions/:id')
  @Header('Cache-Control', 'private, no-store')
  async deleteSuggestion(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const suggestion = await prisma.giftSuggestion.findUnique({ where: { id } });
    if (!suggestion) throw new NotFoundException('پیشنهاد یافت نشد.');
    await prisma.$transaction([
      prisma.giftSuggestion.update({ where: { id }, data: { removedAt: new Date() } }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'GIFT_SUGGESTION_DELETED', targetType: 'GiftSuggestion', targetId: id,
        metadata: { title: suggestion.title },
      } }),
    ]);
    return { ok: true };
  }

  @Get('votes')
  @Header('Cache-Control', 'private, no-store')
  async votes(@Req() request: AdminRequest, @Query('page') page?: string,
    @Query('celebration') celebrationId?: string) {
    await requireAdmin(request);
    return pageResult(await prisma.giftVote.findMany({
      where: { celebrationId },
      skip: pageOffset(page), take: pageSize + 1, orderBy: [{ createdAt: 'desc' }, { celebrationId: 'desc' }, { voterId: 'desc' }],
      select: { celebrationId: true, voterId: true, suggestionId: true, createdAt: true,
        voter: { select: { id: true, displayName: true } },
        suggestion: { select: { id: true, title: true } },
        celebration: { select: { id: true, title: true } } },
    }));
  }

  @Get('selections')
  @Header('Cache-Control', 'private, no-store')
  async selections(@Req() request: AdminRequest, @Query('page') page?: string) {
    await requireAdmin(request);
    return pageResult(await prisma.giftSelection.findMany({
      skip: pageOffset(page), take: pageSize + 1, orderBy: [{ celebrationId: 'asc' }],
      select: { celebrationId: true, suggestionId: true,
        celebration: { select: { id: true, title: true, slug: true } },
        suggestion: { select: { id: true, title: true } } },
    }));
  }

  @Delete('selections/:id')
  @Header('Cache-Control', 'private, no-store')
  async deleteSelection(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const selection = await prisma.giftSelection.findUnique({ where: { celebrationId: id } });
    if (!selection) throw new NotFoundException('انتخاب هدیه یافت نشد.');
    await prisma.$transaction([
      prisma.giftSelection.delete({ where: { celebrationId: id } }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'GIFT_SELECTION_DELETED', targetType: 'GiftSelection', targetId: id,
        metadata: { celebrationId: selection.celebrationId, suggestionId: selection.suggestionId },
      } }),
    ]);
    return { ok: true };
  }
}
