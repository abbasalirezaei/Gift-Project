import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { cookieToken, requireUser } from './auth';
import { readBoardDocument } from './board-document';
import { cardMediaIds, readCardDocument } from './card-document';
import { displayModeField, managementMembership, ownedCelebrationScope, publicCelebrationScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { streamCardImage } from './card-engine';

const documentFields = { version: true, document: true, publishedVersion: true } as const;
const fields = {
  id: true, status: true, ...displayModeField,
  cardDocument: { select: documentFields }, boardDocument: { select: documentFields },
} as const;
const stale = () => new ConflictException('نسخهٔ طرح تغییر کرده است. پیش‌نمایش را دوباره باز کنید.');

export function visibleBoard(document: Prisma.JsonValue) {
  const parsed = readBoardDocument(document);
  return { ...parsed, posts: parsed.posts.filter(post => !post.hidden) };
}

@Controller('owner/celebrations/:slug/design-publication')
@RequiresSession()
export class DesignPublicationController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async preview(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    const record = await prisma.celebration.findFirst({ where: { slug, ...managementMembership(user.id) }, select: fields });
    if (!record) throw new NotFoundException();
    const kind = record.design?.displayMode ?? 'CARD';
    const current = kind === 'BOARD' ? record.boardDocument : record.cardDocument;
    return {
      version: current?.version ?? 0, publishedVersion: current?.publishedVersion ?? null,
      design: !current ? null : kind === 'BOARD'
        ? { kind, document: visibleBoard(current.document) }
        : { kind, document: readCardDocument(current.document) },
    };
  }

  @Post()
  async publish(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() input: { kind?: unknown; version?: unknown; visibility?: unknown }) {
    const user = await requireUser(request);
    const { kind, version, visibility } = input ?? {};
    if ((kind !== 'CARD' && kind !== 'BOARD') || typeof version !== 'number' || !Number.isInteger(version) ||
        version < 1 || version > 2_147_483_647 ||
        (visibility !== undefined && visibility !== 'PRIVATE' && visibility !== 'UNLISTED' && visibility !== 'PUBLIC')) {
      throw new BadRequestException('نسخه یا سطح دسترسی طرح معتبر نیست.');
    }

    try {
      return await prisma.$transaction(async tx => {
        const scope = { ...ownedCelebrationScope(slug, user.id), status: { not: 'CLOSED' as const } };
        const record = await tx.celebration.findFirst({ where: scope, select: fields });
        if (!record) throw new NotFoundException();
        if ((record.design?.displayMode ?? 'CARD') !== kind) throw stale();
        const current = kind === 'BOARD' ? record.boardDocument : record.cardDocument;
        if (current?.version !== version || (record.status === 'DRAFT') !== (visibility !== undefined)) throw stale();

        if (kind === 'BOARD') {
          await tx.boardDocument.update({ where: { celebrationId: record.id }, data: {
            publishedDocument: visibleBoard(current.document), publishedVersion: version,
          } });
        } else {
          const document = readCardDocument(current.document);
          const ids = cardMediaIds(document);
          await tx.cardDocumentAsset.updateMany({ where: {
            celebrationId: record.id, published: true, mediaId: { notIn: ids },
          }, data: { published: false } });
          const { count } = await tx.cardDocumentAsset.updateMany({ where: {
            celebrationId: record.id, active: true, mediaId: { in: ids },
            media: { status: 'READY', storageProvider: 'S3', deletedAt: null },
          }, data: { published: true } });
          if (count !== ids.length) throw new ConflictException('یکی از تصویرهای کارت در دسترس نیست.');
          await tx.cardDocument.update({ where: { celebrationId: record.id }, data: {
            publishedDocument: document, publishedVersion: version,
          } });
        }
        if (visibility !== undefined) {
          await tx.celebration.update({ where: { id: record.id }, data: { status: 'ACTIVE', visibility } });
        }
        return { version };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw stale();
      throw error;
    }
  }
}

@Controller('celebrations/:slug/published-card/media')
export class PublishedCardMediaController {
  @Get(':assetId')
  @Header('Cache-Control', 'no-store')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  async media(@Param('slug') slug: string, @Param('assetId', ParseUUIDPipe) assetId: string,
    @Req() request: Parameters<typeof requireUser>[0]) {
    const base = { id: assetId, status: 'READY' as const, storageProvider: 'S3', deletedAt: null };
    const select = { storageKey: true, contentType: true, sizeBytes: true } as const;
    let asset = await prisma.mediaAsset.findFirst({
      where: { ...base, cardLayers: { some: {
        published: true, cardDocument: { celebration: {
          ...publicCelebrationScope(slug), AND: { OR: [{ design: null }, { design: { displayMode: 'CARD' } }] },
        } },
      } } },
      select,
    });
    if (!asset && cookieToken(request)) {
      const { id } = await requireUser(request);
      asset = await prisma.mediaAsset.findFirst({
        where: { ...base, cardLayers: { some: { published: true, cardDocument: {
          celebration: { slug, ...managementMembership(id) },
        } } } },
        select,
      });
    }
    return streamCardImage(asset);
  }
}
