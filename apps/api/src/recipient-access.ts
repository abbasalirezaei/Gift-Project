import { createHash, randomBytes } from 'node:crypto';
import { Body, Controller, Get, Header, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { requireUser } from './auth';
import { ownedCelebrationScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const missing = () => new NotFoundException('پیوند دریافت جشن در دسترس نیست.');

@Controller('owner/celebrations/:slug/delivery/recipient')
@RequiresSession()
export class RecipientLinkController {
  @Post()
  @Header('Cache-Control', 'private, no-store')
  async rotate(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() input: { revoke?: unknown }) {
    const user = await requireUser(request);
    const token = input?.revoke === true ? null : randomBytes(32).toString('base64url');
    const { count } = await prisma.scheduledDelivery.updateMany({
      where: {
        status: { in: ['SCHEDULED', 'SENT'] },
        celebration: { ...ownedCelebrationScope(slug, user.id), status: 'ACTIVE', archivedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      },
      data: { recipientTokenHash: token ? hash(token) : null },
    });
    if (!count) throw missing();
    return { token };
  }
}

@Controller('recipient')
export class RecipientAccessController {
  @Get(':token')
  @Header('Cache-Control', 'private, no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  async read(@Param('token') token: string) {
    if (!/^[\w-]{43}$/.test(token)) throw missing();
    const record = await prisma.scheduledDelivery.findFirst({
      where: { recipientTokenHash: hash(token), status: { in: ['SCHEDULED', 'SENT'] },
        celebration: { status: 'ACTIVE', archivedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] } },
      select: { status: true, scheduledFor: true, deliveredAt: true },
    });
    if (!record) throw missing();
    return record;
  }
}
