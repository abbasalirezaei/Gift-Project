import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Header, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireUser } from './auth';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { giftParticipant } from './gift-suggestions';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const missing = () => new NotFoundException('رأی‌گیری در دسترس نیست.');
const closed = () => new ConflictException('رأی‌گیری بسته است.');
const duplicate = () => new ConflictException('قبلاً رأی داده‌اید. برای تغییر گزینه، ابتدا رأی خود را لغو کنید.');

export async function giftTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034') throw error;
      if (attempt === 2) throw new ConflictException('رأی‌گیری هم‌زمان تغییر کرد. دوباره تلاش کنید.');
    }
  }
}

async function votingRecord(tx: Prisma.TransactionClient, slug: string, userId: string) {
  const record = await tx.celebration.findFirst({
    where: giftParticipant(slug, userId),
    select: { id: true, giftVoteOpen: true, status: true, expiresAt: true },
  });
  if (!record) throw missing();
  return { id: record.id, open: record.giftVoteOpen && record.status === 'ACTIVE' && (!record.expiresAt || record.expiresAt > new Date()) };
}

@Controller('celebrations/:slug/gift/vote')
@RequiresSession()
export class GiftVotesController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async read(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    return giftTransaction(async tx => {
      const { id, open } = await votingRecord(tx, slug, user.id);
      const vote = await tx.giftVote.findFirst({
        where: { celebrationId: id, voterId: user.id }, select: { suggestionId: true },
      });
      return { open, suggestionId: vote?.suggestionId ?? null };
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
