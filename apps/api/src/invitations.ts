import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { normalizeEmail, requireUser } from './auth';
import { ownedCelebrationScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { sendInvitationEmail } from './invitation-mail';

const lifetime = 7 * 24 * 60 * 60 * 1000;
const fields = { id: true, invitedEmail: true, expiresAt: true, acceptedAt: true, revokedAt: true } as const;
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const unavailable = () => new NotFoundException('دعوت‌نامه معتبر نیست یا دیگر قابل استفاده نیست.');
const tokenData = () => {
  const token = randomBytes(32).toString('base64url');
  return { token, data: { tokenHash: digest(token), expiresAt: new Date(Date.now() + lifetime) } };
};

function activeToken(value: unknown) {
  if (typeof value !== 'string' || !/^[\w-]{43}$/.test(value)) throw unavailable();
  return { tokenHash: digest(value), acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() },
    celebration: { status: { notIn: ['CLOSED', 'SUSPENDED'] as ('CLOSED' | 'SUSPENDED')[] } } };
}

@Controller('owner/celebrations/:slug/invitations')
@RequiresSession()
export class OwnerInvitationsController {
  @Get()
  async list(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    const celebration = await prisma.celebration.findFirst({
      where: ownedCelebrationScope(slug, user.id), select: { status: true, invitations: {
        select: fields, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100,
      } },
    });
    if (!celebration) throw unavailable();
    return { invitations: celebration.invitations, status: celebration.status };
  }

  @Post()
  async create(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { email?: unknown; requestId?: unknown }) {
    const user = await requireUser(request);
    const email = normalizeEmail(body?.email);
    const id = body?.requestId;
    if (typeof id !== 'string' || !uuid.test(id)) throw new BadRequestException('شناسهٔ درخواست معتبر نیست.');
    const { token, data } = tokenData();
    const result = await prisma.$transaction(async (tx) => {
      const celebration = await tx.celebration.findFirst({
        where: { ...ownedCelebrationScope(slug, user.id), status: { not: 'CLOSED' } }, select: { id: true },
      });
      if (!celebration) throw unavailable();
      const created = await tx.invitation.createMany({
        data: [{ ...data, id, celebrationId: celebration.id, invitedById: user.id, invitedEmail: email, role: 'CO_ADMIN' }],
        skipDuplicates: true,
      });
      const invitation = await tx.invitation.findFirst({
        where: { id, celebrationId: celebration.id, invitedById: user.id, invitedEmail: email }, select: fields,
      });
      if (!invitation) throw new ConflictException('شناسهٔ درخواست قبلاً استفاده شده است.');
      return { invitation, created: created.count > 0 };
    });
    if (!result.created) return { invitation: result.invitation };
    const delivered = await sendInvitationEmail(email, token);
    return { invitation: result.invitation, token, delivered };
  }

  @Post(':id/revoke')
  async revoke(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Param('id') id: string) {
    const user = await requireUser(request);
    if (!uuid.test(id)) throw unavailable();
    const result = await prisma.invitation.updateMany({
      where: { id, celebration: ownedCelebrationScope(slug, user.id), acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (!result.count) throw unavailable();
    return { ok: true };
  }

  @Post(':id/resend')
  async resend(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Param('id') id: string) {
    const user = await requireUser(request);
    if (!uuid.test(id)) throw unavailable();
    const { token, data } = tokenData();
    const [invitation] = await prisma.invitation.updateManyAndReturn({
      where: { id, celebration: { ...ownedCelebrationScope(slug, user.id), status: { not: 'CLOSED' } },
        acceptedAt: null, revokedAt: null, invitedEmail: { not: null } },
      data, select: { invitedEmail: true },
    });
    if (!invitation?.invitedEmail) throw unavailable();
    const delivered = await sendInvitationEmail(invitation.invitedEmail, token);
    return { token, expiresAt: data.expiresAt, delivered };
  }
}

@Controller('invitations')
export class InvitationsController {
  @Post('inspect')
  @Header('Cache-Control', 'private, no-store')
  async inspect(@Body() body: { token?: unknown }) {
    const invitation = await prisma.invitation.findFirst({
      where: activeToken(body?.token), select: { expiresAt: true },
    });
    if (!invitation) throw unavailable();
    return invitation;
  }

  @Post('accept')
  @RequiresSession()
  accept(@Req() request: Parameters<typeof requireUser>[0], @Body() body: { token?: unknown }) {
    return this.respond(request, body?.token, true);
  }

  @Post('decline')
  @RequiresSession()
  decline(@Req() request: Parameters<typeof requireUser>[0], @Body() body: { token?: unknown }) {
    return this.respond(request, body?.token, false);
  }

  private async respond(request: Parameters<typeof requireUser>[0], token: unknown, accept: boolean) {
    const user = await requireUser(request);
    return prisma.$transaction(async (tx) => {
      const account = await tx.user.findFirst({
        where: { id: user.id, deletedAt: null, emailVerifiedAt: { not: null } }, select: { email: true },
      });
      if (!account?.email) throw unavailable();
      const where = { ...activeToken(token), invitedEmail: account.email, role: 'CO_ADMIN' as const };
      const invitation = await tx.invitation.findFirst({ where, select: { id: true, celebrationId: true } });
      if (!invitation) throw unavailable();
      const claimed = await tx.invitation.updateMany({
        where: { ...where, id: invitation.id },
        data: accept ? { acceptedAt: new Date() } : { revokedAt: new Date() },
      });
      if (!claimed.count) throw unavailable();
      if (accept) await tx.celebrationMember.createMany({
        data: [{ celebrationId: invitation.celebrationId, userId: user.id, role: 'CO_ADMIN' }], skipDuplicates: true,
      });
      return { ok: true };
    });
  }
}
