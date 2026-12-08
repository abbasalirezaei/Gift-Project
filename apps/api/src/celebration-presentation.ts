import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { prisma } from './db';

export const displayModeField = { design: { select: { displayMode: true } } } as const;
export const appearanceField = { design: { select: { displayMode: true, design: true } } } as const;

export function readDisplayMode(value: unknown) {
  if (value === 'CARD' || value === 'BOARD') return value;
  throw new BadRequestException('حالت نمایش معتبر نیست.');
}

export function withDisplayMode<T extends { design: { displayMode: 'CARD' | 'BOARD'; design?: Prisma.JsonValue } | null }>(record: T) {
  const { design, ...celebration } = record;
  const document = design?.design;
  const appearance = document && typeof document === 'object' && !Array.isArray(document) ? document.appearance : undefined;
  return { ...celebration, displayMode: design?.displayMode ?? ('CARD' as const), appearance };
}

export function publicCelebrationScope(slug?: string): Prisma.CelebrationWhereInput {
  return { slug, status: 'ACTIVE', visibility: { in: ['PUBLIC', 'UNLISTED'] },
    OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] };
}

export function ownedCelebrationScope(slug: string, userId: string): Prisma.CelebrationWhereInput {
  return { slug, AND: [{ status: { not: 'SUSPENDED' } }], members: { some: { userId, role: 'OWNER' } } };
}

export function managedCelebrationScope(slug: string, userId: string): Prisma.CelebrationWhereInput {
  return { slug, status: { notIn: ['CLOSED', 'SUSPENDED'] }, members: { some: { userId, role: { in: ['OWNER', 'CO_ADMIN'] } } } };
}

export function managementMembership(userId: string): Prisma.CelebrationWhereInput {
  return { OR: [
    { members: { some: { userId, role: 'OWNER' } } },
    { status: { notIn: ['CLOSED', 'SUSPENDED'] }, members: { some: { userId, role: 'CO_ADMIN' } } },
  ] };
}

const pageSize = 24;
export const publicMessageScope = { moderationStatus: 'VISIBLE', visibility: 'PUBLIC', hiddenByHost: false, removedByHostAt: null } as const;

export async function listPresentationMessages(
  celebration: Prisma.CelebrationWhereInput,
  audience: 'public' | 'owner',
  cursor?: string,
) {
  const where: Prisma.ContributionWhereInput = {
    celebration,
    status: 'CONFIRMED',
    message: { is: audience === 'public' ? publicMessageScope : { moderationStatus: 'VISIBLE', removedByHostAt: null } },
  };
  if (cursor !== undefined && (typeof cursor !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(cursor))) {
    throw new BadRequestException('صفحهٔ پیام‌ها معتبر نیست.');
  }
  const anchor = cursor ? await prisma.contribution.findFirst({
    where: { ...where, id: cursor },
    select: { createdAt: true, id: true },
  }) : undefined;
  if (cursor && !anchor) throw new BadRequestException('فهرست پیام‌ها تغییر کرده است. صفحه را دوباره باز کنید.');
  const rows = await prisma.contribution.findMany({
    where: {
      ...where,
      ...(anchor ? { OR: [
        { createdAt: { gt: anchor.createdAt } },
        { createdAt: anchor.createdAt, id: { gt: anchor.id } },
      ] } : {}),
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: pageSize + 1,
    select: presentationFields,
  });
  const page = rows.slice(0, pageSize);
  return {
    items: page.flatMap(({ id, anonymous, guestName, message }) => message ? [{
      id, author: anonymous ? 'ناشناس' : guestName || 'همراه جشن', body: message.body,
      isSignature: message.isSignature, color: message.color, font: message.font,
      ...(message.mediaId ? { mediaId: message.mediaId } : {}),
    }] : []),
    nextCursor: rows.length > pageSize ? page.at(-1)?.id ?? null : null,
  };
}

const presentationFields = { id: true, anonymous: true, guestName: true,
  message: { select: { body: true, isSignature: true, color: true, font: true, mediaId: true } },
} as const;

export async function listPinnedMessages(celebration: Prisma.CelebrationWhereInput) {
  const rows = await prisma.contribution.findMany({
    where: { celebration, status: 'CONFIRMED', message: { is: { ...publicMessageScope, pinnedAt: { not: null } } } },
    orderBy: [{ message: { pinnedAt: 'desc' } }, { id: 'desc' }], take: 12, select: presentationFields,
  });
  return rows.flatMap(({ id, anonymous, guestName, message }) => message ? [{
    id, author: anonymous ? 'ناشناس' : guestName || 'همراه جشن', body: message.body,
    isSignature: message.isSignature, color: message.color, font: message.font,
    ...(message.mediaId ? { mediaId: message.mediaId } : {}),
  }] : []);
}
