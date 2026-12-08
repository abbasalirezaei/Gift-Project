import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Header, NotFoundException, Param, Post, Query, Req } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { requireUser } from './auth';
import { RequiresSession } from './features/auth/session.guard';
import { giftOrganizer, giftParticipant } from './gift-suggestions';
import { ownedCelebrationScope } from './celebration-presentation';
import { giftTransaction } from './gift-transaction';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const missing = () => new NotFoundException('رأی‌گیری در دسترس نیست.');
const closed = () => new ConflictException('رأی‌گیری بسته است.');
const duplicate = () => new ConflictException('قبلاً رأی داده‌اید. برای تغییر گزینه، ابتدا رأی خود را لغو کنید.');
const finalGiftFields = { id: true, title: true, description: true } as const;
const selectionFields = { select: { suggestion: { select: finalGiftFields } } } as const;

async function votingRecord(tx: Prisma.TransactionClient, slug: string, userId: string) {
  const record = await tx.celebration.findFirst({
    where: giftParticipant(slug, userId),
    select: { id: true, giftVoteOpen: true, status: true, expiresAt: true, giftSelection: selectionFields },
  });
  if (!record) throw missing();
  return { id: record.id, selectedGift: record.giftSelection?.suggestion ?? null,
    open: record.giftVoteOpen && record.status === 'ACTIVE' && (!record.expiresAt || record.expiresAt > new Date()) };
}

@Controller('celebrations/:slug/gift/vote')
@RequiresSession()
export class GiftVotesController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async read(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    return giftTransaction(async tx => {
      const { id, open, selectedGift } = await votingRecord(tx, slug, user.id);
      const vote = await tx.giftVote.findFirst({
        where: { celebrationId: id, voterId: user.id }, select: { suggestionId: true },
      });
      return { open, suggestionId: vote?.suggestionId ?? null, selectedGift };
    });
  }

  @Post()
  async cast(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() input: { suggestionId?: unknown }) {
    const user = await requireUser(request);
    if (typeof input?.suggestionId !== 'string' || !uuid.test(input.suggestionId)) throw new BadRequestException('گزینهٔ رأی معتبر نیست.');
    const suggestionId = input.suggestionId.toLowerCase();
    return giftTransaction(async tx => {
      const { id, open } = await votingRecord(tx, slug, user.id);
      if (!open) throw closed();
      if (!await tx.giftSuggestion.findFirst({ where: { id: suggestionId, celebrationId: id, removedAt: null }, select: { id: true } })) throw missing();
      const voteKey = { celebrationId: id, voterId: user.id };
      await tx.giftVote.createMany({ data: [{ ...voteKey, suggestionId }], skipDuplicates: true });
      const vote = await tx.giftVote.findUniqueOrThrow({ where: { celebrationId_voterId: voteKey }, select: { suggestionId: true } });
      if (vote.suggestionId !== suggestionId) throw duplicate();
      return vote;
    });
  }

  @Delete()
  async cancel(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    return giftTransaction(async tx => {
      const { id, open } = await votingRecord(tx, slug, user.id);
      if (!open) throw closed();
      await tx.giftVote.deleteMany({ where: { celebrationId: id, voterId: user.id } });
      return { suggestionId: null };
    });
  }
}

@Controller('owner/celebrations/:slug/gift/votes')
@RequiresSession()
export class GiftPollManagementController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async results(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Query('after') after?: string) {
    const user = await requireUser(request);
    if (after !== undefined && (typeof after !== 'string' || !uuid.test(after))) throw new BadRequestException();
    return giftTransaction(async tx => {
      const record = await tx.celebration.findFirst({
        where: giftOrganizer(slug, user.id),
        select: { id: true, giftVoteOpen: true, giftSelection: selectionFields,
          members: { where: { userId: user.id, role: 'OWNER' }, select: { role: true } } },
      });
      if (!record) throw missing();
      const scope = { celebrationId: record.id, removedAt: null };
      const [rows, voteCount] = await Promise.all([
        tx.giftSuggestion.findMany({
          where: { ...scope, id: after ? { gt: after } : undefined }, orderBy: { id: 'asc' }, take: 31,
          select: { ...finalGiftFields, _count: { select: { votes: true } } },
        }),
        tx.giftVote.count({ where: { celebrationId: record.id, suggestion: { removedAt: null } } }),
      ]);
      return {
        open: record.giftVoteOpen, selectedGift: record.giftSelection?.suggestion ?? null, canChoose: record.members.length > 0, voteCount,
        items: rows.slice(0, 30).map(({ _count, ...item }) => ({ ...item, votes: _count.votes })),
        nextCursor: rows.length > 30 ? rows[29].id : null,
      };
    });
  }

  @Post('state')
  async state(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Body() input: { open?: unknown }) {
    const user = await requireUser(request);
    const open = input?.open;
    if (typeof open !== 'boolean') throw new BadRequestException('وضعیت رأی‌گیری معتبر نیست.');
    return giftTransaction(async tx => {
      const record = await tx.celebration.findFirst({ where: giftOrganizer(slug, user.id),
        select: { id: true, status: true, giftSelection: { select: { suggestionId: true } }, expiresAt: true } });
      if (!record) throw missing();
      if (open && (record.giftSelection || record.status !== 'ACTIVE' || (record.expiresAt && record.expiresAt <= new Date()) ||
          !await tx.giftSuggestion.count({ where: { celebrationId: record.id, removedAt: null } }))) {
        throw new ConflictException('باز کردن رأی‌گیری به جشن فعال، پیشنهاد موجود و انتخاب نهایی‌نشده نیاز دارد.');
      }
      await tx.celebration.update({ where: { id: record.id }, data: { giftVoteOpen: open } });
      return { open };
    });
  }

  @Post('select')
  async select(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Body() input: { suggestionId?: unknown }) {
    const user = await requireUser(request);
    if (typeof input?.suggestionId !== 'string' || !uuid.test(input.suggestionId)) throw new BadRequestException('گزینهٔ نهایی معتبر نیست.');
    const suggestionId = input.suggestionId.toLowerCase();
    return giftTransaction(async tx => {
      const record = await tx.celebration.findFirst({
        where: { ...ownedCelebrationScope(slug, user.id), archivedAt: null, status: { not: 'CLOSED' } },
        select: { id: true, giftVoteOpen: true, giftSelection: { select: { suggestionId: true } } },
      });
      if (!record) throw missing();
      if (record.giftVoteOpen || (record.giftSelection && record.giftSelection.suggestionId !== suggestionId)) {
        throw new ConflictException('برای انتخاب نهایی رأی‌گیری باید بسته و انتخاب قبلی خالی باشد.');
      }
      const selectedGift = await tx.giftSuggestion.findFirst({
        where: { id: suggestionId, celebrationId: record.id, removedAt: null }, select: finalGiftFields,
      });
      if (!selectedGift) throw missing();
      await tx.giftSelection.createMany({ data: [{ celebrationId: record.id, suggestionId }], skipDuplicates: true });
      const saved = await tx.giftSelection.findUniqueOrThrow({ where: { celebrationId: record.id }, select: { suggestionId: true } });
      if (saved.suggestionId !== suggestionId) throw new ConflictException('هدیهٔ نهایی قبلاً انتخاب شده است.');
      return { selectedGift };
    });
  }
}
