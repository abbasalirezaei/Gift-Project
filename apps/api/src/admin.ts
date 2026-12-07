import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException,
  Get, Header, Headers, Param, ParseUUIDPipe, Post, Query, Req,
} from '@nestjs/common';
import { ReportStatus } from '@prisma/client';
import { requireUser } from './auth';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

type SessionRequest = Parameters<typeof requireUser>[0];
const pageSize = 20;
const recentFirst = [{ createdAt: 'desc' }, { id: 'desc' }] as const;

export async function requireAdmin(request: SessionRequest) {
  const user = await requireUser(request);
  const ids = (process.env.ADMIN_USER_IDS ?? '').split(',').map((id) => id.trim().toLowerCase());
  if (!ids.includes(user.id.toLowerCase())) throw new ForbiddenException();
  return user;
}

function pageOffset(page: string | undefined) {
  if (page === undefined) return 0;
  if (!/^[1-9]\d{0,5}$/.test(page)) throw new BadRequestException();
  return (Number(page) - 1) * pageSize;
}

function pageResult<T>(rows: T[]) {
  return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

export function checkWriteHeader(marker: string | undefined) {
  if (marker !== '1') throw new ForbiddenException();
}

@Controller('admin')
@RequiresSession()
export class AdminController {
  @Get('access')
  @Header('Cache-Control', 'private, no-store')
  async access(@Req() request: SessionRequest) {
    await requireAdmin(request);
    return { allowed: true };
  }

  @Get('users')
  @Header('Cache-Control', 'private, no-store')
  async users(@Req() request: SessionRequest, @Query('page') page?: string) {
    await requireAdmin(request);
    return pageResult(await prisma.user.findMany({
      skip: pageOffset(page), take: pageSize + 1, orderBy: [...recentFirst],
      select: { id: true, displayName: true, email: true, createdAt: true, deletedAt: true },
    }));
  }

  @Get('reports')
  @Header('Cache-Control', 'private, no-store')
  async reports(@Req() request: SessionRequest, @Query('page') page?: string) {
    await requireAdmin(request);
    return pageResult(await prisma.moderationReport.findMany({
      skip: pageOffset(page), take: pageSize + 1, orderBy: [...recentFirst],
      select: { id: true, type: true, status: true, details: true, createdAt: true,
        message: { select: { body: true } } },
    }));
  }

  @Post('reports/:id/status')
  async reviewReport(
    @Req() request: SessionRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string, @Body() body: { previous?: unknown; status?: unknown },
  ) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const previous = Object.values(ReportStatus).find((status) => status === body?.previous);
    const status = Object.values(ReportStatus).find((value) => value === body?.status);
    if (!previous || !status || previous === status) throw new BadRequestException();
    await prisma.$transaction(async (tx) => {
      const result = await tx.moderationReport.updateMany({ where: { id, status: previous }, data: { status } });
      if (!result.count) throw new ConflictException();
      await tx.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'REPORT_STATUS_CHANGED', targetType: 'ModerationReport',
        targetId: id, metadata: { previous, status },
      } });
    });
    return { ok: true };
  }

  @Post('users/:id/name')
  async renameUser(
    @Req() request: SessionRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { displayName?: unknown; previous?: unknown },
  ) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const name = typeof body?.displayName === 'string' ? body.displayName.trim() : '';
    if (!name || name.length > 100 || typeof body?.previous !== 'string') throw new BadRequestException();
    const previous = body.previous;
    await prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({ where: { id, deletedAt: null, displayName: previous }, data: { displayName: name } });
      if (!result.count) throw new ConflictException();
      await tx.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'USER_DISPLAY_NAME_CHANGED', targetType: 'User', targetId: id,
      } });
    });
    return { ok: true };
  }
}
