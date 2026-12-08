import { BadRequestException, Controller, Get, Header, NotFoundException, Param, Query, Req } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { requireUser } from './auth';
import { managementMembership } from './celebration-presentation';
import { RequiresSession } from './features/auth/session.guard';
import { giftTransaction } from './gift-transaction';
import { paymentProvider } from './payment-provider';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const pageSize = 25;

function refundAmount(metadata: Prisma.JsonValue) {
  const amount = metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata.amount : null;
  if (typeof amount !== 'string' || !/^[1-9]\d{0,17}$/.test(amount)) {
    throw new Error('Ledger refund is missing its amount');
  }
  return `-${amount}`;
}

@Controller('owner/celebrations/:slug/finances')
@RequiresSession()
export class FinancialLedgerController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async read(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Query('after') after?: string) {
    const user = await requireUser(request);
    if (after !== undefined && (typeof after !== 'string' || !uuid.test(after))) throw new BadRequestException('صفحهٔ تراکنش‌ها معتبر نیست.');
    return giftTransaction(async tx => {
      const celebration = await tx.celebration.findFirst({
        where: { slug, ...managementMembership(user.id) },
        select: { id: true, title: true, currency: true, goalAmount: true,
          members: { where: { userId: user.id, role: 'OWNER' }, select: { role: true } } },
      });
      if (!celebration) throw new NotFoundException('خلاصهٔ مالی در دسترس نیست.');
      const payment = { currency: celebration.currency, contribution: { celebrationId: celebration.id, type: 'FINANCIAL' } } as const;
      const scope = { type: { in: ['CAPTURE', 'REFUND'] }, payment: { ...payment, status: 'SUCCEEDED' } } satisfies Prisma.PaymentTransactionWhereInput;
      const anchor = after ? await tx.paymentTransaction.findFirst({
        where: { ...scope, id: after }, select: { id: true, createdAt: true },
      }) : null;
      if (after && !anchor) throw new BadRequestException('صفحهٔ تراکنش‌ها معتبر نیست.');
      const [gross, refunded, pending, entries] = await Promise.all([
        tx.payment.aggregate({ where: { ...payment, status: 'SUCCEEDED' }, _sum: { amount: true } }),
        tx.refund.aggregate({ where: { status: 'SUCCEEDED', payment: { ...payment, status: 'SUCCEEDED' } }, _sum: { amount: true } }),
        tx.payment.aggregate({ where: { ...payment, status: { in: ['CREATED', 'PENDING', 'PROCESSING'] } }, _sum: { amount: true } }),
        tx.paymentTransaction.findMany({
          where: { ...scope, ...(anchor ? { OR: [
            { createdAt: { lt: anchor.createdAt } }, { createdAt: anchor.createdAt, id: { lt: anchor.id } },
          ] } : {}) },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: pageSize + 1,
          select: { id: true, paymentId: true, type: true, createdAt: true, metadata: true,
            payment: { select: { amount: true, currency: true, provider: true, providerReference: true } } },
        }),
      ]);
      const received = gross._sum.amount ?? 0n;
      const returned = refunded._sum.amount ?? 0n;
      return {
        title: celebration.title, currency: celebration.currency, goal: celebration.goalAmount?.toString() ?? null,
        gross: received.toString(), refunded: returned.toString(), net: (received - returned).toString(),
        pending: (pending._sum.amount ?? 0n).toString(), canRequestRefund: celebration.members.length > 0,
        items: entries.slice(0, pageSize).map(entry => ({
          id: entry.id, paymentId: entry.paymentId, type: entry.type, createdAt: entry.createdAt, currency: entry.payment.currency,
          amount: entry.type === 'REFUND' ? refundAmount(entry.metadata) : entry.payment.amount.toString(),
          refundable: entry.type === 'CAPTURE' && entry.payment.provider === paymentProvider.name && !!entry.payment.providerReference,
        })),
        nextCursor: entries.length > pageSize ? entries[pageSize - 1].id : null,
      };
    });
  }
}
