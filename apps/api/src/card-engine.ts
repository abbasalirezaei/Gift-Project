import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, Post, Req, ServiceUnavailableException, StreamableFile } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireUser } from './auth';
import { cardMediaIds, editCardDocument, initialCardDocument, readCardDocument } from './card-document';
import { managedCelebrationScope, managementMembership, withDisplayMode } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { lockOwnedMedia } from './media-ownership';
import { readUpload } from './object-storage';

const fields = { id: true, cardTheme: true, design: { select: { design: true, displayMode: true } },
  cardDocument: { select: { version: true, document: true } } } as const;
const unavailable = () => new NotFoundException('کارت در دسترس نیست.');
const stale = () => new ConflictException('نسخهٔ کارت تغییر کرده است. آخرین نسخه را دوباره بارگیری کنید.');

export async function streamCardImage(asset: { storageKey: string; contentType: string | null; sizeBytes: bigint | null } | null) {
  if (!asset?.contentType || !asset.sizeBytes || asset.sizeBytes > 5_242_880n) throw unavailable();
  const bytes = await readUpload(asset.storageKey, Number(asset.sizeBytes)).catch(() => {
    throw new ServiceUnavailableException('خواندن تصویر موقتاً ممکن نیست.');
  });
  if (!bytes) throw unavailable();
  return new StreamableFile(bytes, { type: asset.contentType, length: bytes.length });
}

@Controller('owner/celebrations/:slug/card')
@RequiresSession()
export class CardEngineController {
  @Get('media/:assetId')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  async media(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Param('assetId') assetId: string) {
    const { id } = await requireUser(request);
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(assetId)) throw unavailable();
    const asset = await prisma.mediaAsset.findFirst({
      where: { id: assetId, status: 'READY', storageProvider: 'S3', deletedAt: null, cardLayers: {
        some: { active: true, cardDocument: { celebration: { slug, ...managementMembership(id) } } },
      } },
      select: { storageKey: true, contentType: true, sizeBytes: true },
    });
    return streamCardImage(asset);
  }

  @Get()
  async read(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const { id } = await requireUser(request);
    const record = await prisma.celebration.findFirst({ where: { slug, ...managementMembership(id) }, select: fields });
    if (!record) throw unavailable();
    const { cardDocument, cardTheme, appearance, displayMode } = withDisplayMode(record);
    if (displayMode !== 'CARD') throw unavailable();
    return { version: cardDocument?.version ?? 0, document: cardDocument ? readCardDocument(cardDocument.document) : initialCardDocument(record.id),
      legacy: { cardTheme, appearance } };
  }

  @Post('edit')
  async edit(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() input: { version?: unknown; command?: unknown }) {
    const { id } = await requireUser(request);
    const version = input?.version;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 0 || version >= 2_147_483_647) {
      throw new BadRequestException('نسخهٔ کارت معتبر نیست.');
    }
    try {
      return await prisma.$transaction(async tx => {
        const scope = managedCelebrationScope(slug, id);
        const record = await tx.celebration.findFirst({ where: scope, select: fields });
        if (!record || record.design?.displayMode === 'BOARD') throw unavailable();
        const current = record.cardDocument;
        if ((current?.version ?? 0) !== version) throw stale();
        const base = current ? readCardDocument(current.document) : initialCardDocument(record.id);
        const document = editCardDocument(base, input.command);
        const mediaIds = cardMediaIds(document);
        const priorMedia = new Set(cardMediaIds(base));
        const additions = mediaIds.filter(mediaId => !priorMedia.has(mediaId));
        for (const mediaId of additions) await lockOwnedMedia(tx, mediaId, id, record.id);
        if (version === 0) {
          const created = await tx.cardDocument.createMany({
            data: [{ celebrationId: record.id, document }], skipDuplicates: true,
          });
          if (!created.count) throw stale();
        } else {
          const changed = await tx.cardDocument.updateMany({
            where: { celebrationId: record.id, version }, data: { document, version: { increment: 1 } },
          });
          if (!changed.count) throw stale();
        }
        await tx.cardDocumentAsset.updateMany({
          where: { celebrationId: record.id, active: true, mediaId: { notIn: mediaIds } }, data: { active: false },
        });
        if (additions.length) {
          await tx.cardDocumentAsset.createMany({
            data: additions.map(mediaId => ({ celebrationId: record.id, mediaId })), skipDuplicates: true,
          });
          await tx.cardDocumentAsset.updateMany({
            where: { celebrationId: record.id, active: false, mediaId: { in: additions } }, data: { active: true },
          });
        }
        return { version: version + 1, document };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw stale();
      throw error;
    }
  }
}
