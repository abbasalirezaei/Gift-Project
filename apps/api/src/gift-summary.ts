import type { Prisma } from '@prisma/client';
import { prisma } from './db';

export const giftSettings = { financialEnabled: true, showTotal: true, showAmounts: true } as const;
type GiftSettings = Record<keyof typeof giftSettings, boolean>;

export async function giftSummary(scope: Prisma.CelebrationWhereInput, settings: GiftSettings | null,
  currency: string, goal: bigint | null, owner = false) {
  if (!settings?.financialEnabled) return null;
  const where = { celebration: scope, type: 'FINANCIAL', status: 'CONFIRMED', amount: { not: null } } as const;
  const [total, recent] = await Promise.all([
    owner || settings.showTotal ? prisma.contribution.aggregate({ where, _sum: { amount: true } }) : null,
    owner || settings.showAmounts ? prisma.contribution.findMany({
      where, select: { id: true, amount: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 20,
    }) : [],
  ]);
  return { currency, goal: goal?.toString() ?? null, total: total ? String(total._sum.amount ?? 0n) : null,
    recent: recent.map(({ id, amount }) => ({ id, amount: String(amount) })) };
}
