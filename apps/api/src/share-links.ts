import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { requireUser } from './auth';
import { ownedCelebrationScope, publicCelebrationScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const unavailable = () => new NotFoundException('پیوند اشتراک در دسترس نیست.');
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const fields = { id: true, expiresAt: true, revokedAt: true, createdAt: true } as const;

@Controller('owner/celebrations/:slug/share-links')
@RequiresSession()
export class OwnerShareLinksController {
  @Get()
  async list(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    const record = await prisma.celebration.findFirst({
      where: ownedCelebrationScope(slug, user.id),
      select: { status: true, visibility: true, expiresAt: true, shareLinks: { select: fields, take: 100,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] } },
    });
    if (!record) throw unavailable();
    return { canCreate: record.status === 'ACTIVE' && record.visibility !== 'PRIVATE' && (!record.expiresAt || record.expiresAt > new Date()),
      links: record.shareLinks };
  }

  @Post()
  async create(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Body() input: { requestId?: unknown }) {
    const user = await requireUser(request);
    if (typeof input?.requestId !== 'string' || !uuid.test(input.requestId)) throw new BadRequestException('شناسهٔ درخواست معتبر نیست.');
    const id = input.requestId.toLowerCase();
    const token = randomBytes(32).toString('base64url');
    return prisma.$transaction(async tx => {
      const celebration = await tx.celebration.findFirst({
        where: { ...ownedCelebrationScope(slug, user.id), ...publicCelebrationScope(slug) }, select: { id: true },
      });
      if (!celebration) throw unavailable();
      const { count } = await tx.celebrationShareLink.createMany({ skipDuplicates: true, data: [{
        id, celebrationId: celebration.id, tokenHash: hash(token), expiresAt: new Date(Date.now() + 7 * 86_400_000),
      }] });
      const link = await tx.celebrationShareLink.findFirst({ where: { id, celebrationId: celebration.id }, select: fields });
      if (!link) throw new ConflictException('شناسهٔ درخواست قبلاً استفاده شده است.');
      return { link, ...(count ? { token } : {}) };
    });
  }

  @Post(':id/revoke')
  async revoke(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Param('id') id: string) {
    const user = await requireUser(request);
    if (!uuid.test(id)) throw unavailable();
    const where = { id, celebration: ownedCelebrationScope(slug, user.id) };
    const { count } = await prisma.celebrationShareLink.updateMany({ where: { ...where, revokedAt: null }, data: { revokedAt: new Date() } });
    if (!count && !await prisma.celebrationShareLink.findFirst({ where, select: { id: true } })) throw unavailable();
    return { ok: true };
  }
}

@Controller('share-links')
export class ShareLinksController {
  @Post('validate')
  @Header('Cache-Control', 'private, no-store')
  async validate(@Body() input: { token?: unknown }) {
    if (typeof input?.token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(input.token)) throw unavailable();
    const link = await prisma.celebrationShareLink.findFirst({
      where: { tokenHash: hash(input.token), revokedAt: null, expiresAt: { gt: new Date() }, celebration: publicCelebrationScope() },
      select: { celebration: { select: { slug: true } } },
    });
    if (!link) throw unavailable();
    return link.celebration;
  }
}
