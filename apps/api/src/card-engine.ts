import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireUser } from './auth';
import { editCardDocument, initialCardDocument, readCardDocument } from './card-document';
import { managedCelebrationScope, managementMembership, withDisplayMode } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

const fields = { id: true, cardTheme: true, design: { select: { design: true, displayMode: true } },
  cardDocument: { select: { version: true, document: true } } } as const;
const unavailable = () => new NotFoundException('کارت در دسترس نیست.');
const stale = () => new ConflictException('نسخهٔ کارت تغییر کرده است. آخرین نسخه را دوباره بارگیری کنید.');

@Controller('owner/celebrations/:slug/card')
@RequiresSession()
export class CardEngineController {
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
        return { version: version + 1, document };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw stale();
      throw error;
    }
  }
}
