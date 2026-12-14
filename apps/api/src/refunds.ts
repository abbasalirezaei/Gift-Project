import { BadRequestException, Body, ConflictException, Controller, Get, Header, Headers, NotFoundException, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { RefundStatus, type Prisma } from '@prisma/client';
import { checkWriteHeader, requireAdmin } from './admin';
import { requireUser } from './auth';
import { managementMembership, ownedCelebrationScope } from './celebration-presentation';
import { RequiresSession } from './features/auth/session.guard';
import { giftTransaction } from './gift-transaction';
import { paymentProvider } from './payment-provider';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const pageSize = 25;
const reserving = ['REQUESTED', 'APPROVED', 'PROCESSING', 'SUCCEEDED'] as const;
const missing = () => new NotFoundException('بازپرداخت در دسترس نیست.');
const fields = {
  id: true, paymentId: true, amount: true, status: true, reason: true, failureReason: true, createdAt: true, processedAt: true,
  payment: { select: { currency: true, contribution: { select: { celebration: { select: { title: true } } } } } },
} as const;
const simulatedPayments = { status: 'SUCCEEDED', provider: paymentProvider.name, providerReference: { not: null },
  contribution: { type: 'FINANCIAL' } } as const;
type RefundRow = Prisma.RefundGetPayload<{ select: typeof fields }>;

function present({ amount, payment, ...refund }: RefundRow) {
  return { ...refund, amount: amount.toString(), currency: payment.currency, celebrationTitle: payment.contribution.celebration.title };
}

function queryId(value: unknown) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !uuid.test(value)) throw new BadRequestException('شناسهٔ بازپرداخت معتبر نیست.');
  return value.toLowerCase();
}

async function available(tx: Prisma.TransactionClient, paymentId: string, captured: bigint) {
  const { _sum } = await tx.refund.aggregate({
    where: { paymentId, status: { in: [...reserving] } }, _sum: { amount: true },
  });
  return captured - (_sum.amount ?? 0n);
}

async function list(tx: Prisma.TransactionClient, scope: Prisma.RefundWhereInput, after?: string) {
  const cursor = after ? await tx.refund.findFirst({ where: { ...scope, id: after }, select: { id: true, createdAt: true } }) : null;
  if (after && !cursor) throw new BadRequestException('صفحهٔ بازپرداخت‌ها معتبر نیست.');
  const rows = await tx.refund.findMany({
    where: cursor ? { AND: [scope, { OR: [
      { createdAt: { lt: cursor.createdAt } }, { createdAt: cursor.createdAt, id: { lt: cursor.id } },
    ] }] } : scope,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: pageSize + 1, select: fields,
  });
  return { items: rows.slice(0, pageSize).map(present), nextCursor: rows.length > pageSize ? rows[pageSize - 1].id : null };
}

@Controller('owner/celebrations/:slug/finances/refunds')
@RequiresSession()
export class OrganizerRefundsController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async read(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Query('payment') payment?: string, @Query('after') cursor?: string) {
    const user = await requireUser(request);
    const paymentId = queryId(payment);
    const after = queryId(cursor);
    return giftTransaction(async tx => {
      const celebration = await tx.celebration.findFirst({
        where: { slug, ...managementMembership(user.id) }, select: {
          id: true, members: { where: { userId: user.id, role: 'OWNER' }, select: { role: true } },
        },
      });
      if (!celebration) throw missing();
      const scope = { ...simulatedPayments, contribution: { ...simulatedPayments.contribution, celebrationId: celebration.id } };
      const record = paymentId ? await tx.payment.findFirst({
        where: { ...scope, id: paymentId }, select: { id: true, amount: true, currency: true },
      }) : null;
      if (paymentId && !record) throw missing();
      const page = await list(tx, { payment: scope, paymentId }, after);
      return {
        ...page, canRequest: celebration.members.length > 0,
        payment: record && { ...record, amount: record.amount.toString(),
          available: (await available(tx, record.id, record.amount)).toString() },
      };
    });
  }

  @Post()
  @Header('Cache-Control', 'private, no-store')
  async request(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() input: { paymentId?: unknown; requestId?: unknown; amount?: unknown; reason?: unknown }) {
    const user = await requireUser(request);
    const paymentId = queryId(input?.paymentId);
    const idempotencyKey = queryId(input?.requestId);
    const reason = typeof input?.reason === 'string' ? input.reason.trim() : '';
    if (!paymentId || !idempotencyKey || !reason || reason.length > 500 || typeof input?.amount !== 'string' ||
        !/^[1-9]\d{0,17}$/.test(input.amount)) throw new BadRequestException('مبلغ، دلیل یا شناسهٔ بازپرداخت معتبر نیست.');
    const amount = BigInt(input.amount);
    return giftTransaction(async tx => {
      const payment = await tx.payment.findFirst({
        where: { id: paymentId, ...simulatedPayments, contribution: {
          ...simulatedPayments.contribution, celebration: ownedCelebrationScope(slug, user.id),
        } }, select: { amount: true },
      });
      if (!payment) throw missing();
      const previous = await tx.refund.findUnique({ where: { idempotencyKey }, select: fields });
      if (previous) {
        if (previous.paymentId !== paymentId || previous.amount !== amount || previous.reason !== reason) {
          throw new ConflictException('شناسهٔ درخواست قبلاً برای بازپرداخت دیگری استفاده شده است.');
        }
        return present(previous);
      }
      if (amount > await available(tx, paymentId, payment.amount)) throw new ConflictException('مبلغ از ماندهٔ قابل بازپرداخت بیشتر است.');
      return present(await tx.refund.create({ data: { paymentId, amount, reason, idempotencyKey }, select: fields }));
    }, true);
  }
}

@Controller('admin/refunds')
@RequiresSession()
export class AdminRefundsController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async read(@Req() request: Parameters<typeof requireUser>[0], @Query('after') cursor?: string,
    @Query('status') statusFilter?: string, @Query('q') search?: string) {
    await requireAdmin(request);
    const after = queryId(cursor);
    const status = Object.values(RefundStatus).find(value => value === statusFilter);
    if (statusFilter !== undefined && !status) throw new BadRequestException();
    const q = typeof search === 'string' ? search.trim().slice(0, 120) : '';
    const scope = { payment: simulatedPayments };
    const where: Prisma.RefundWhereInput = {
      ...scope, status,
      ...(q ? { OR: [
        { payment: { contribution: { celebration: { title: { contains: q, mode: 'insensitive' } } } } },
        ...(uuid.test(q) ? [{ id: q }, { paymentId: q }] : []),
      ] } : {}),
    };
    return giftTransaction(async tx => {
      const results = await list(tx, where, after);
      const counts = await tx.refund.groupBy({ by: ['status'], where: scope, _count: { _all: true } });
      return { ...results, counts: Object.fromEntries(counts.map(row => [row.status, row._count._all])) };
    });
  }

  @Post(':id/decision')
  @Header('Cache-Control', 'private, no-store')
  async decide(@Req() request: Parameters<typeof requireUser>[0], @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string, @Body() input: { action?: unknown; confirmed?: unknown }) {
    const admin = await requireAdmin(request);
    checkWriteHeader(marker);
    const action = input?.action;
    if ((action !== 'approve' && action !== 'reject') || input.confirmed !== true) throw new BadRequestException('تصمیم بازپرداخت را تأیید کنید.');
    return giftTransaction(async tx => {
      const record = await tx.refund.findFirst({
        where: { id, payment: simulatedPayments }, select: { ...fields, payment: { select: {
          ...fields.payment.select, providerReference: true, amount: true, contributionId: true,
        } } },
      });
      if (!record?.payment.providerReference) throw missing();
      if (record.status !== 'REQUESTED') {
        const sameDecision = action === 'reject' ? record.status === 'CANCELLED' : record.status === 'SUCCEEDED' || record.status === 'FAILED';
        if (!sameDecision) throw new ConflictException('درخواست قبلاً تعیین تکلیف شده است.');
        return present(record);
      }
      if (action === 'approve' && await available(tx, record.paymentId, record.payment.amount) < 0n) {
        throw new ConflictException('ماندهٔ پرداخت برای تأیید بازپرداخت کافی نیست.');
      }
      const result = action === 'approve' ? paymentProvider.refund({
        id, amount: record.amount, currency: record.payment.currency, paymentReference: record.payment.providerReference,
      }) : { status: 'CANCELLED' as const };
      const updated = await tx.refund.update({
        where: { id }, data: { status: result.status, processedAt: new Date(),
          ...(result.status === 'FAILED' ? { failureReason: result.reason } : {}),
          ...(result.status === 'SUCCEEDED' ? { providerReference: result.reference } : {}),
        }, select: fields,
      });
      if (result.status === 'SUCCEEDED') {
        await tx.paymentTransaction.create({ data: {
          provider: paymentProvider.name, paymentId: record.paymentId, providerEventId: result.reference, type: 'REFUND',
          metadata: { refundId: id, amount: record.amount.toString(), currency: record.payment.currency },
        } });
        const finances = { status: 'SUCCEEDED', contributionId: record.payment.contributionId } as const;
        const captured = await tx.payment.aggregate({ where: finances, _sum: { amount: true } });
        const refunded = await tx.refund.aggregate({ where: { status: 'SUCCEEDED', payment: finances }, _sum: { amount: true } });
        await tx.contribution.update({ where: { id: record.payment.contributionId }, data: {
          status: (refunded._sum.amount ?? 0n) >= (captured._sum.amount ?? 0n) ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
        } });
      }
      await tx.adminAuditLog.create({ data: {
        actorId: admin.id, action: 'REFUND_DECIDED', targetType: 'Refund', targetId: id,
        metadata: { decision: action, status: result.status, paymentId: record.paymentId },
      } });
      return present(updated);
    }, true);
  }
}
