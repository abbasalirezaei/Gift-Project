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

@Controller('admin/invitations')
@RequiresSession()
export class AdminInvitationsController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: AdminRequest, @Query('page') page?: string,
    @Query('celebration') celebrationId?: string, @Query('accepted') accepted?: string, @Query('q') search?: string) {
    await requireAdmin(request);
    const acceptedFlag = accepted === 'true' ? true : accepted === 'false' ? false : undefined;
    const q = typeof search === 'string' ? search.trim().slice(0, 120) : '';
    const skip = pageOffset(page);
    const now = new Date();
    const [rows, total, acceptedCount, pending, revoked] = await Promise.all([
      prisma.invitation.findMany({
      where: { celebrationId, ...(q ? { OR: [
        { invitedEmail: { contains: q, mode: 'insensitive' } },
        { celebration: { title: { contains: q, mode: 'insensitive' } } },
      ] } : {}), ...(acceptedFlag === true ? { acceptedAt: { not: null } } : acceptedFlag === false ? { acceptedAt: null } : {}) },
      skip, take: pageSize + 1, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, celebrationId: true, invitedById: true, invitedEmail: true, role: true,
        tokenHash: true, expiresAt: true, acceptedAt: true, revokedAt: true, createdAt: true,
        invitedBy: { select: { id: true, displayName: true, email: true } },
        celebration: { select: { id: true, title: true, slug: true } } },
      }),
      prisma.invitation.count(),
      prisma.invitation.count({ where: { acceptedAt: { not: null }, revokedAt: null } }),
      prisma.invitation.count({ where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: now } } }),
      prisma.invitation.count({ where: { revokedAt: { not: null } } }),
    ]);
    return { ...pageResult(rows), counts: { total, accepted: acceptedCount, pending, revoked } };
  }

  @Post(':id/revoke')
  @Header('Cache-Control', 'private, no-store')
  async revoke(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const invitation = await prisma.invitation.findUnique({ where: { id } });
    if (!invitation) throw new NotFoundException('دعوت‌نامه یافت نشد.');
    if (invitation.revokedAt !== null || invitation.acceptedAt !== null) throw new ConflictException('دعوت‌نامه قبلاً لغو یا پذیرفته شده است.');
    await prisma.$transaction([
      prisma.invitation.update({ where: { id }, data: { revokedAt: new Date() } }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'INVITATION_REVOKED', targetType: 'Invitation', targetId: id,
        metadata: { email: invitation.invitedEmail, celebrationId: invitation.celebrationId },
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
    const invitation = await prisma.invitation.findUnique({ where: { id } });
    if (!invitation) throw new NotFoundException('دعوت‌نامه یافت نشد.');
    await prisma.$transaction([
      prisma.invitation.delete({ where: { id } }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'INVITATION_DELETED', targetType: 'Invitation', targetId: id,
      } }),
    ]);
    return { ok: true };
  }
}
