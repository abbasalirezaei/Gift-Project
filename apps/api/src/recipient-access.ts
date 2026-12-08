import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { cookieToken, requireUser } from './auth';
import { appearanceField, listPresentationMessages, ownedCelebrationScope, publicCelebrationScope, publicMessageScope, withDisplayMode } from './celebration-presentation';
import { readCardDocument } from './card-document';
import { streamCardImage } from './card-engine';
import { visibleBoard } from './design-publication';
import { giftSettings, giftSummary } from './gift-summary';
import { giftTransaction } from './gift-transaction';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const missing = () => new NotFoundException('پیوند دریافت جشن در دسترس نیست.');
function active() {
  return { status: 'ACTIVE' as const, archivedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] };
}

function delivered(token: string) {
  if (!/^[\w-]{43}$/.test(token)) throw missing();
  return { ...active(), scheduledDelivery: { recipientTokenHash: hash(token), status: 'SENT' as const } };
}
const visibleImage = { status: 'READY', storageProvider: 'S3', deletedAt: null } as const;
const contributed: Prisma.ContributionWhereInput = { status: { in: ['CONFIRMED', 'PARTIALLY_REFUNDED'] } };
function memories(celebration: Prisma.CelebrationWhereInput): Prisma.MediaAssetWhereInput[] {
  return [
    { celebrationCovers: { some: celebration } },
    { messages: { some: { ...publicMessageScope, contribution: { status: 'CONFIRMED', celebration } } } },
  ];
}

@Controller('owner/celebrations/:slug/delivery/recipient')
@RequiresSession()
export class RecipientLinkController {
  @Post()
  @Header('Cache-Control', 'private, no-store')
  async rotate(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() input: { revoke?: unknown }) {
    const user = await requireUser(request);
    const token = input?.revoke === true ? null : randomBytes(32).toString('base64url');
    const { count } = await prisma.scheduledDelivery.updateMany({
      where: {
        status: { in: ['SCHEDULED', 'SENT'] },
        celebration: { ...ownedCelebrationScope(slug, user.id), ...active() },
      },
      data: { recipientTokenHash: token ? hash(token) : null },
    });
    if (!count) throw missing();
    return { token };
  }
}

@Controller('recipient')
export class RecipientAccessController {
  @Get(':token')
  @Header('Cache-Control', 'private, no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  async read(@Param('token') token: string) {
    if (!/^[\w-]{43}$/.test(token)) throw missing();
    const record = await prisma.scheduledDelivery.findFirst({
      where: { recipientTokenHash: hash(token), status: { in: ['SCHEDULED', 'SENT'] },
        celebration: active() },
      select: { status: true, scheduledFor: true, deliveredAt: true },
    });
    if (!record) throw missing();
    return record;
  }

  @Get(':token/content')
  @Header('Cache-Control', 'private, no-store')
  @Header('Referrer-Policy', 'no-referrer')
  async content(@Param('token') token: string) {
    const scope = delivered(token);
    const record = await prisma.celebration.findFirst({ where: scope, select: {
      slug: true, title: true, description: true, cardTheme: true, coverId: true, ...appearanceField,
      beneficiary: { select: { displayName: true } }, currency: true, goalAmount: true,
      giftSelection: { select: { suggestion: { select: { title: true, description: true } } } },
      settings: { select: giftSettings }, cardDocument: { select: { publishedDocument: true } }, boardDocument: { select: { publishedDocument: true } },
      scheduledDelivery: { select: { thanksText: true } },
    } });
    if (!record) throw missing();
    const { cardDocument, boardDocument, giftSelection, settings, currency, goalAmount, scheduledDelivery, ...rest } = record;
    const presentation = withDisplayMode(rest);
    const publishedDesign = presentation.displayMode === 'BOARD'
      ? boardDocument?.publishedDocument && { kind: 'BOARD', document: visibleBoard(boardDocument.publishedDocument) }
      : cardDocument?.publishedDocument && { kind: 'CARD', document: readCardDocument(cardDocument.publishedDocument) };
    const [messagePage, gifts] = await Promise.all([listPresentationMessages(scope, 'public'), giftSummary(scope, settings, currency, goalAmount)]);
    return { ...presentation, publishedDesign: publishedDesign ?? null, messagePage, gifts, selectedGift: giftSelection?.suggestion ?? null,
      thanks: scheduledDelivery?.thanksText ?? null };
  }

  @Post(':token/thanks')
  @Header('Cache-Control', 'private, no-store')
  async thank(@Param('token') token: string, @Body() input: { text?: unknown }) {
    const scope = delivered(token);
    const text = typeof input?.text === 'string' ? input.text.trim() : '';
    if (!text || text.length > 1000) throw new BadRequestException('متن پیام تشکر معتبر نیست.');
    return giftTransaction(async tx => {
      const { count } = await tx.scheduledDelivery.updateMany({
        where: { recipientTokenHash: hash(token), celebration: scope, thanksText: null },
        data: { thanksText: text, thankedAt: new Date() },
      });
      if (!count) {
        const existing = await tx.scheduledDelivery.findFirst({
          where: { recipientTokenHash: hash(token), celebration: scope }, select: { thanksText: true },
        });
        if (!existing) throw missing();
        if (existing.thanksText !== text) throw new ConflictException('پیام تشکر قبلاً ثبت شده است.');
      }
      return { text };
    });
  }

  @Get(':token/messages')
  @Header('Cache-Control', 'private, no-store')
  async messages(@Param('token') token: string, @Query('cursor') cursor?: string) {
    const scope = delivered(token);
    if (!await prisma.celebration.findFirst({ where: scope, select: { id: true } })) throw missing();
    return listPresentationMessages(scope, 'public', cursor);
  }

  @Get(':token/media/:id')
  @Header('Cache-Control', 'private, no-store')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  @Header('Referrer-Policy', 'no-referrer')
  async media(@Param('token') token: string, @Param('id', ParseUUIDPipe) id: string) {
    const scope = delivered(token);
    const asset = await prisma.mediaAsset.findFirst({
      where: { id, ...visibleImage, OR: [
        ...memories(scope),
        { cardLayers: { some: { published: true, cardDocument: { celebration: {
          ...scope, AND: { OR: [{ design: null }, { design: { displayMode: 'CARD' } }] },
        } } } } },
      ] },
      select: { storageKey: true, contentType: true, sizeBytes: true },
    });
    return streamCardImage(asset);
  }

  @Get(':token/gallery')
  @Header('Cache-Control', 'private, no-store')
  async gallery(@Param('token') token: string, @Query('after') after?: string) {
    const scope = delivered(token);
    if (after !== undefined && (typeof after !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(after))) {
      throw new BadRequestException('صفحهٔ گالری معتبر نیست.');
    }
    if (!await prisma.celebration.findFirst({ where: scope, select: { id: true } })) throw missing();
    const items = await prisma.mediaAsset.findMany({
      where: { ...visibleImage, OR: memories(scope), id: after ? { gt: after } : undefined,
        contentType: { in: ['image/jpeg', 'image/png', 'image/webp'] }, sizeBytes: { gt: 0n, lte: 5_242_880n } },
      orderBy: { id: 'asc' }, take: 25, select: { id: true },
    });
    return { items: items.slice(0, 24), nextCursor: items.length > 24 ? items[23].id : null };
  }
}

@Controller('celebrations/:slug/thanks')
export class CelebrationThanksController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async read(@Param('slug') slug: string, @Req() request: Parameters<typeof requireUser>[0]) {
    const user = cookieToken(request) ? await requireUser(request) : null;
    const record = await prisma.scheduledDelivery.findFirst({
      where: { status: 'SENT', thanksText: { not: null }, celebration: { slug, ...active(), AND: { OR: [
        publicCelebrationScope(slug),
        ...(user ? [{ contributions: { some: { userId: user.id, ...contributed } } }] : []),
      ] } } },
      select: { thanksText: true },
    });
    return { text: record?.thanksText ?? null };
  }
}
