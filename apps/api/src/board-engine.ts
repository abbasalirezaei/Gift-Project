import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { initialBoardDocument } from '@gift/shared';
import { requireUser } from './auth';
import { editBoardDocument, readBoardDocument } from './board-document';
import { managedCelebrationScope, managementMembership, withDisplayMode } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

const fields = { id: true, cardTheme: true, design: { select: { design: true, displayMode: true } },
  boardDocument: { select: { version: true, document: true } } } as const;
const missing = () => new NotFoundException('برد در دسترس نیست.');
const stale = () => new ConflictException('نسخهٔ برد تغییر کرده است. آخرین نسخه را دوباره بارگیری کنید.');

@Controller('owner/celebrations/:slug/board')
@RequiresSession()
export class BoardEngineController {
  @Get()
  async read(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    const record = await prisma.celebration.findFirst({ where: { slug, ...managementMembership(user.id) }, select: fields });
    if (!record || record.design?.displayMode !== 'BOARD') throw missing();
    const { cardTheme, appearance } = withDisplayMode(record);
    return { version: record.boardDocument?.version ?? 0,
      document: record.boardDocument ? readBoardDocument(record.boardDocument.document) : initialBoardDocument(),
      legacy: { cardTheme, appearance } };
  }

  @Post('edit')
  async edit(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() input: { version?: unknown; command?: unknown }) {
    const user = await requireUser(request);
    const version = input?.version;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 0 || version >= 2_147_483_647) {
      throw new BadRequestException('نسخهٔ برد معتبر نیست.');
    }
    try {
      return await prisma.$transaction(async tx => {
        const record = await tx.celebration.findFirst({ where: managedCelebrationScope(slug, user.id), select: fields });
        if (!record || record.design?.displayMode !== 'BOARD') throw missing();
        const current = record.boardDocument;
        if ((current?.version ?? 0) !== version) throw stale();
        const document = editBoardDocument(current ? readBoardDocument(current.document) : initialBoardDocument(), input.command);
        const changed = current
          ? await tx.boardDocument.updateMany({ where: { celebrationId: record.id, version }, data: { document, version: { increment: 1 } } })
          : await tx.boardDocument.createMany({ data: [{ celebrationId: record.id, document }], skipDuplicates: true });
        if (!changed.count) throw stale();
        return { version: version + 1, document };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw stale();
      throw error;
    }
  }
}
