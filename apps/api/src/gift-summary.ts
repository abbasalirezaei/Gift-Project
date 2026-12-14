import type { Prisma } from '@prisma/client';
import { prisma } from './db';

export const giftSettings = { financialEnabled: true, showTotal: true, showAmounts: true } as const;
type GiftSettings = Record<keyof typeof giftSettings, boolean>;

export const collectedGiftStatuses = ['CONFIRMED', 'PARTIALLY_REFUNDED'] as const;

export async function refundedGiftAmount(tx: Prisma.TransactionClient, where: Prisma.ContributionWhereInput) {
  const { _sum } = await tx.refund.aggregate({
    where: { status: 'SUCCEEDED', payment: { status: 'SUCCEEDED', contribution: where } }, _sum: { amount: true },
  });
  return _sum.amount ?? 0n;
}

export async function netGiftAmount(tx: Prisma.TransactionClient, scope: Prisma.ContributionWhereInput) {
  const [gross, returned] = await Promise.all([
    tx.contribution.aggregate({ where: { ...scope, type: 'FINANCIAL', status: { in: [...collectedGiftStatuses] } }, _sum: { amount: true } }),
    refundedGiftAmount(tx, { ...scope, type: 'FINANCIAL', status: 'PARTIALLY_REFUNDED' }),
  ]);
  return (gross._sum.amount ?? 0n) - returned;
}

export async function giftSummary(scope: Prisma.CelebrationWhereInput, settings: GiftSettings | null,
  currency: string, goal: bigint | null, owner = false) {
  if (!settings?.financialEnabled) return null;
  const base = { currency, goal: goal?.toString() ?? null };
  if (!owner && !settings.showTotal && !settings.showAmounts) return { ...base, total: null, recent: [] };
  return prisma.$transaction(async tx => {
    const [total, recent] = await Promise.all([
      owner || settings.showTotal ? netGiftAmount(tx, { celebration: scope }) : null,
      owner || settings.showAmounts ? tx.contribution.findMany({
        where: { celebration: scope, type: 'FINANCIAL', status: { in: [...collectedGiftStatuses] }, amount: { not: null } },
        select: { id: true, amount: true, status: true, payments: { where: { status: 'SUCCEEDED' },
          select: { refunds: { where: { status: 'SUCCEEDED' }, select: { amount: true } } } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 20,
      }) : [],
    ]);
    return { ...base, total: total?.toString() ?? null, recent: recent.map(({ id, amount, status, payments }) => {
      const totalReturned = status === 'PARTIALLY_REFUNDED'
        ? payments.flatMap(payment => payment.refunds).reduce((sum, refund) => sum + refund.amount, 0n)
        : 0n;
      return { id, amount: ((amount ?? 0n) - totalReturned).toString() };
    }) };
  }, { isolationLevel: 'RepeatableRead' });
}

export async function giftTotalsByCelebration(financialIds: string[]) {
  return financialIds.length ? await prisma.$transaction(async tx => {
    const totals = await tx.contribution.groupBy({ by: ['celebrationId', 'status'], where: {
      celebrationId: { in: financialIds },
      type: 'FINANCIAL', status: { in: [...collectedGiftStatuses] },
    }, _sum: { amount: true } });
    const amounts = await Promise.all(totals.map(async ({ celebrationId, status, _sum }) => {
      const returned = status === 'PARTIALLY_REFUNDED'
        ? await refundedGiftAmount(tx, { celebrationId, type: 'FINANCIAL', status })
        : 0n;
      return { celebrationId, amount: (_sum.amount ?? 0n) - returned };
    }));
    const totalsById = new Map<string, bigint>();
    for (const { celebrationId, amount } of amounts) totalsById.set(celebrationId, (totalsById.get(celebrationId) ?? 0n) + amount);
    return totalsById;
  }, { isolationLevel: 'RepeatableRead' }) : new Map<string, bigint>();
}
