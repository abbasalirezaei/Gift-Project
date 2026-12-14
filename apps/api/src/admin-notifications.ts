import { NotificationType } from '@prisma/client';
import { BadRequestException, ConflictException, Controller, Delete, Get, Header, Headers, NotFoundException, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { checkWriteHeader, requireAdmin } from './admin';
import { notificationText } from './notifications';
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

@Controller('admin/notifications')
@RequiresSession()
export class AdminNotificationsController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: AdminRequest, @Query('page') page?: string,
    @Query('user') userId?: string, @Query('read') read?: string, @Query('type') type?: string, @Query('q') search?: string, @Query('locale') locale?: string) {
    await requireAdmin(request);
    const notificationType = Object.values(NotificationType).find(value => value === type);
    if (type !== undefined && notificationType === undefined) throw new BadRequestException();
    const readFlag = read === 'true' ? true : read === 'false' ? false : undefined;
    const q = typeof search === 'string' ? search.trim().slice(0, 120) : '';
    const skip = pageOffset(page);
    const [rows, readCount, unread, hidden] = await Promise.all([
      prisma.notification.findMany({
      where: { userId, readAt: readFlag === true ? { not: null } : readFlag === false ? null : undefined, type: notificationType, ...(q ? { OR: [
        { user: { displayName: { contains: q, mode: 'insensitive' } } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
        { payload: { path: ['title'], string_contains: q } },
      ] } : {}) },
      skip, take: pageSize + 1, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, userId: true, type: true, payload: true, readAt: true, visible: true,
        createdAt: true, user: { select: { id: true, displayName: true, email: true } } },
      }),
      prisma.notification.count({ where: { visible: true, readAt: { not: null } } }),
      prisma.notification.count({ where: { visible: true, readAt: null } }),
      prisma.notification.count({ where: { visible: false } }),
    ]);
    const result = pageResult(rows);
    return {
      ...result,
      items: result.items.map(row => ({ ...row, preview: notificationText(row.type, row.payload, locale) })),
      counts: { total: readCount + unread + hidden, read: readCount, unread, hidden },
    };
  }

  @Post(':id/read')
  @Header('Cache-Control', 'private, no-store')
  async markRead(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const notification = await prisma.notification.findUnique({ where: { id } });
    if (!notification) throw new NotFoundException('اعلان یافت نشد.');
    if (notification.readAt !== null) throw new ConflictException('اعلان قبلاً خوانده شده است.');
    await prisma.$transaction([
      prisma.notification.update({ where: { id }, data: { readAt: new Date() } }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'NOTIFICATION_MARKED_READ', targetType: 'Notification', targetId: id,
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
    const notification = await prisma.notification.findUnique({ where: { id } });
    if (!notification) throw new NotFoundException('اعلان یافت نشد.');
    await prisma.$transaction([
      prisma.notification.delete({ where: { id } }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'NOTIFICATION_DELETED', targetType: 'Notification', targetId: id,
      } }),
    ]);
    return { ok: true };
  }
}
