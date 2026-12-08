import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { prisma } from '../../db';

export type SessionRequest = { headers: { cookie?: string } };

export const SESSION_COOKIE = 'gift_session';

const requestSessions = new WeakMap<SessionRequest, Promise<SessionUser>>();
type SessionUser = Awaited<ReturnType<typeof loadSession>>;

export function cookieToken(request: SessionRequest) {
  return request.headers.cookie?.match(/(?:^|;\s*)gift_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1] ?? null;
}

export function requireUser(request: SessionRequest) {
  const cached = requestSessions.get(request);
  if (cached) return cached;
  const session = loadSession(request);
  requestSessions.set(request, session);
  return session;
}

async function loadSession(request: SessionRequest) {
    const token = cookieToken(request);
    if (!token) throw new UnauthorizedException();
    const session = await prisma.authSession.findFirst({
      where: {
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: { gt: new Date() },
        user: { deletedAt: null, blockedAt: null },
      },
      select: { user: { select: { id: true, email: true, displayName: true } } },
    });
    if (!session) throw new UnauthorizedException();
    return session.user;
}

@Injectable()
export class AuthService {
  requireUser(request: SessionRequest) {
    return requireUser(request);
  }
}
