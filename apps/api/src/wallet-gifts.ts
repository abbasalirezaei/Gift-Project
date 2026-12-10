import type { Prisma } from '@prisma/client';
import { giftTransaction } from './gift-transaction';
import { prisma } from './db';

export const openingBalance = () => process.env.NODE_ENV === 'production' ? 0n : 100_000n;

export async function claimPendingGifts(tx: Prisma.TransactionClient, userId: string, email: string, now = new Date()) {
  const rows = await tx.pendingWalletGift.updateManyAndReturn({
    where: { email, senderId: { not: userId }, expiresAt: { gt: now }, claimedAt: null, refundedAt: null },
    data: { claimedAt: now }, select: { senderId: true, requestId: true, amountToman: true },
  });
  if (!rows.length) return 0;
  const amount = rows.reduce((total, row) => total + row.amountToman, 0n);
  await tx.wallet.upsert({ where: { userId }, create: { userId, balanceToman: openingBalance() + amount },
    update: { balanceToman: { increment: amount } } });
  await tx.walletTransfer.createMany({ data: rows.map(row => ({ ...row, recipientId: userId })) });
  return rows.length;
}

export async function refundPendingGift(tx: Prisma.TransactionClient, senderId: string, requestId: string, now: Date, expired = false) {
  const [row] = await tx.pendingWalletGift.updateManyAndReturn({
    where: { senderId, requestId, claimedAt: null, refundedAt: null, ...(expired && { expiresAt: { lte: now } }) },
    data: { refundedAt: now }, select: { amountToman: true },
  });
  if (!row) return false;
  await tx.wallet.update({ where: { userId: senderId }, data: { balanceToman: { increment: row.amountToman } } });
  return true;
}

export async function expirePendingGifts(now = new Date()) {
  const expired = await prisma.pendingWalletGift.findMany({
    where: { claimedAt: null, refundedAt: null, expiresAt: { lte: now } },
    orderBy: [{ expiresAt: 'asc' }, { senderId: 'asc' }, { requestId: 'asc' }], take: 25,
    select: { senderId: true, requestId: true },
  });
  for (const row of expired) {
    await giftTransaction(tx => refundPendingGift(tx, row.senderId, row.requestId, now, true), true);
  }
}
