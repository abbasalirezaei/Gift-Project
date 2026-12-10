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

@Controller('admin/media')
@RequiresSession()
export class AdminMediaController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: AdminRequest, @Query('page') page?: string, @Query('status') status?: string,
    @Query('owner') owner?: string) {
    await requireAdmin(request);
    const mediaStatus = Object.values(['UPLOADED', 'PROCESSING', 'READY', 'FAILED', 'DELETED'] as const).find(v => v === status);
    if (status && !mediaStatus) throw new BadRequestException();
    const ownerId = owner === undefined ? undefined : owner;
    return pageResult(await prisma.mediaAsset.findMany({
      where: { status: mediaStatus, ...(ownerId ? { ownerId } : {}) },
      skip: pageOffset(page), take: pageSize + 1, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, ownerId: true, storageProvider: true, storageKey: true, originalName: true,
        contentType: true, sizeBytes: true, status: true, createdAt: true, deletedAt: true,
        owner: { select: { id: true, displayName: true, email: true } } },
    }));
  }

  @Post(':id/restore')
  @Header('Cache-Control', 'private, no-store')
  async restore(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const media = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!media) throw new NotFoundException('فایل یافت نشد.');
    if (media.deletedAt === null) throw new ConflictException('فایل قبلاً فعال است.');
    await prisma.$transaction([
      prisma.mediaAsset.update({ where: { id }, data: { deletedAt: null } }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'MEDIA_RESTORED', targetType: 'MediaAsset', targetId: id,
        metadata: { originalName: media.originalName },
      } }),
    ]);
    return { ok: true };
  }

  @Delete(':id')
  @Header('Cache-Control', 'private, no-store')
  async remove(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const media = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!media) throw new NotFoundException('فایل یافت نشد.');
    if (media.deletedAt !== null) throw new ConflictException('فایل قبلاً حذف شده است.');
    await prisma.$transaction([
      prisma.mediaAsset.update({ where: { id }, data: { deletedAt: new Date() } }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'MEDIA_DELETED', targetType: 'MediaAsset', targetId: id,
        metadata: { originalName: media.originalName },
      } }),
    ]);
    return { ok: true };
  }
}
