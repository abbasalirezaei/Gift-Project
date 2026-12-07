import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { normalizeEmail, requireUser } from './auth';
import { ownedCelebrationScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { endCelebration } from './celebration-lifecycle';

@Controller('owner/celebrations/:slug')
@RequiresSession()
export class CelebrationTeamController {
  @Post('pause')
  pause(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    return this.transition(request, slug, 'ACTIVE', 'PAUSED');
  }

  @Post('resume')
  resume(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    return this.transition(request, slug, 'PAUSED', 'ACTIVE');
  }

  private async transition(request: Parameters<typeof requireUser>[0], slug: string, from: 'ACTIVE' | 'PAUSED', to: 'ACTIVE' | 'PAUSED') {
    const user = await requireUser(request);
    const scope = ownedCelebrationScope(slug, user.id);
    const updated = await prisma.celebration.updateMany({ where: { ...scope, status: from }, data: { status: to } });
    if (updated.count) return { status: to };
    const celebration = await prisma.celebration.findFirst({ where: scope, select: { status: true } });
    if (!celebration) throw new NotFoundException('جشن پیدا نشد.');
    if (celebration.status === to) return { status: to };
    throw new ConflictException('تغییر وضعیت از حالت فعلی ممکن نیست.');
  }

  @Get('team')
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const { id } = await requireUser(request);
    const celebration = await prisma.celebration.findFirst({
      where: ownedCelebrationScope(slug, id),
      select: { members: {
        where: { role: 'CO_ADMIN', user: { deletedAt: null } },
        orderBy: { userId: 'asc' },
        select: { user: { select: { id: true, displayName: true, email: true } } },
      } },
    });
    if (!celebration) throw new NotFoundException();
    return { coAdmins: celebration.members.map(({ user }) => user) };
  }

  @Post('team')
  @Header('Cache-Control', 'private, no-store')
  async add(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { email?: unknown }) {
    const { id } = await requireUser(request);
    const email = normalizeEmail(body?.email);
    return prisma.$transaction(async (tx) => {
      const celebration = await tx.celebration.findFirst({
        where: { ...ownedCelebrationScope(slug, id), status: { not: 'CLOSED' } }, select: { id: true },
      });
      if (!celebration) throw new NotFoundException();
      const account = await tx.user.findFirst({
        where: { email, deletedAt: null, emailVerifiedAt: { not: null } }, select: { id: true },
      });
      if (!account || account.id === id) throw new BadRequestException('ایمیل یک حساب تأییدشدهٔ دیگر را وارد کنید.');
      await tx.celebrationMember.createMany({
        data: [{ celebrationId: celebration.id, userId: account.id, role: 'CO_ADMIN' }], skipDuplicates: true,
      });
      return { ok: true };
    });
  }

  @Post('team/remove')
  @Header('Cache-Control', 'private, no-store')
  async remove(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { userId?: unknown }) {
    const { id } = await requireUser(request);
    if (typeof body?.userId !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(body.userId)) {
      throw new BadRequestException('شناسهٔ حساب معتبر نیست.');
    }
    const userId = body.userId;
    return prisma.$transaction(async (tx) => {
      const celebration = await tx.celebration.findFirst({
        where: { ...ownedCelebrationScope(slug, id), status: { not: 'CLOSED' } }, select: { id: true },
      });
      if (!celebration) throw new NotFoundException();
      await tx.celebrationMember.deleteMany({ where: { celebrationId: celebration.id, userId, role: 'CO_ADMIN' } });
      return { ok: true };
    });
  }

  @Post('clone')
  @Header('Cache-Control', 'private, no-store')
  async clone(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const { id } = await requireUser(request);
    const source = await prisma.celebration.findFirst({
      where: ownedCelebrationScope(slug, id),
      select: {
        title: true, description: true, occasion: true, occasionCategoryId: true, cardTheme: true,
        currency: true, goalType: true, goalAmount: true, coverId: true,
        beneficiary: { select: { displayName: true } }, settings: true,
        design: { select: { displayMode: true, design: true } },
        cardDocument: { select: { document: true, assets: { where: { active: true }, select: { mediaId: true } } } },
        boardDocument: { select: { document: true } },
      },
    });
    if (!source) throw new NotFoundException();
    const { title, beneficiary, design, settings, cardDocument, boardDocument, ...fields } = source;
    const document = design?.design;
    const appearance = document && typeof document === 'object' && !Array.isArray(document) ? document.appearance : undefined;
    const { celebrationId: _celebrationId, ...configuration } = settings ?? {};
    return prisma.celebration.create({
      data: {
        ...fields, slug: randomUUID(), title: `کپی ${title}`.slice(0, 120), visibility: 'PRIVATE', status: 'DRAFT',
        members: { create: { userId: id, role: 'OWNER' } },
        ...(beneficiary ? { beneficiary: { create: beneficiary } } : {}),
        ...(settings ? { settings: { create: configuration } } : {}),
        ...(cardDocument && cardDocument.document !== null ? { cardDocument: { create: {
          document: cardDocument.document as Prisma.InputJsonValue,
          ...(cardDocument.assets.length ? { assets: { createMany: { data: cardDocument.assets } } } : {}),
        } } } : {}),
        ...(boardDocument && boardDocument.document !== null ? { boardDocument: { create: {
          document: boardDocument.document as Prisma.InputJsonValue,
        } } } : {}),
        ...(design ? { design: { create: {
          displayMode: design.displayMode,
          design: appearance == null ? {} : { appearance: appearance as Prisma.InputJsonValue },
        } } } : {}),
      },
      select: { slug: true },
    });
  }

  @Post('archive')
  @Header('Cache-Control', 'private, no-store')
  async archive(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { confirmed?: unknown }) {
    return this.finish(request, slug, body?.confirmed, true);
  }

  @Post('close')
  close(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { confirmed?: unknown }) {
    return this.finish(request, slug, body?.confirmed, false);
  }

  @Post('expiration')
  async expiration(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { days?: unknown }) {
    const { id } = await requireUser(request);
    const days = body?.days;
    if (days !== null && (typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > 365)) {
      throw new BadRequestException('مهلت باید بین ۱ تا ۳۶۵ روز باشد.');
    }
    const expiresAt = days === null ? null : new Date(Date.now() + days * 86_400_000);
    const result = await prisma.celebration.updateMany({
      where: { ...ownedCelebrationScope(slug, id), status: { in: ['ACTIVE', 'PAUSED'] } }, data: { expiresAt },
    });
    if (!result.count) throw new NotFoundException('جشن قابل تنظیم نیست.');
    return { expiresAt };
  }

  private async finish(request: Parameters<typeof requireUser>[0], slug: string, confirmed: unknown, archive: boolean) {
    const { id } = await requireUser(request);
    if (confirmed !== true) throw new BadRequestException(archive ? 'بایگانی جشن را تأیید کنید.' : 'بستن جشن را تأیید کنید.');
    const scope = ownedCelebrationScope(slug, id);
    const celebration = await prisma.celebration.findFirst({ where: scope, select: { id: true, status: true, archivedAt: true } });
    if (!celebration) throw new NotFoundException('جشن پیدا نشد.');
    if (archive ? celebration.archivedAt : celebration.status === 'CLOSED') return { ok: true };
    const where = archive ? { ...scope, archivedAt: null } : { ...scope, status: { not: 'CLOSED' as const } };
    if (!await endCelebration(where, celebration.id, archive ? new Date() : undefined)) {
      const current = await prisma.celebration.findFirst({ where: scope, select: { status: true, archivedAt: true } });
      if (!(archive ? current?.archivedAt : current?.status === 'CLOSED')) {
        throw new ConflictException('تغییر وضعیت انجام نشد. اگر ارسال در جریان است، پس از پایان آن دوباره تلاش کنید.');
      }
    }
    return { ok: true };
  }
}
