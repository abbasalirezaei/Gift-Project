import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { prisma } from '../../db';

export type SessionRequest = { headers: { cookie?: string } };

@Injectable()
export class AuthService {
  async requireUser(request: SessionRequest) {
    const token = request.headers.cookie?.match(/(?:^|;\s*)gift_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
    if (!token) throw new UnauthorizedException();
    const session = await prisma.authSession.findFirst({
      where: {
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: { gt: new Date() },
        user: { deletedAt: null },
      },
      select: { user: { select: { id: true, email: true, displayName: true } } },
    });
    if (!session) throw new UnauthorizedException();
    return session.user;
  }
}
