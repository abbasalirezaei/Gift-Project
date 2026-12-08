import { createHash, randomUUID } from 'node:crypto';
import { BadRequestException, Body, ConflictException, Controller, Get, Header, Headers, NotFoundException, Param, ParseUUIDPipe, Post, Req, UnauthorizedException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { cookieToken, requireUser } from './auth';
import { publicCelebrationScope } from './celebration-presentation';
import { prisma } from './db';
import { giftTransaction } from './gift-transaction';
import { type PaymentEvent, paymentOutcome, paymentProvider, simulatedPaymentProvider } from './payment-provider';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const unavailable = () => new NotFoundException('پرداخت در دسترس نیست.');
const publicFields = { id: true, status: true, currency: true, amount: true, createdAt: true } as const;
const paymentFields = { ...publicFields, providerReference: true, contributionId: true,
  contribution: { select: { anonymous: true, guestName: true, guestEmail: true, celebrationId: true } } } as const;
const contributionSettings = {
  financialEnabled: true, overfundingEnabled: true, guestContributionsEnabled: true,
  requireAccount: true, requireName: true, requireEmail: true, anonymousEnabled: true,
} as const;

function present(payment: Prisma.PaymentGetPayload<{ select: typeof publicFields }>) {
  const { id, status, currency, amount, createdAt } = payment;
  return { id, status, currency, amount: amount.toString(), createdAt };
}

async function actor(request: Parameters<typeof requireUser>[0], token: unknown) {
  if (cookieToken(request)) {
    const user = await requireUser(request);
    return { userId: user.id, checkoutTokenHash: null };
  }
  if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) throw new UnauthorizedException('نشست پرداخت معتبر نیست.');
  return { userId: null, checkoutTokenHash: createHash('sha256').update(token).digest('hex') };
}

function ownedPayment(slug: string, owner: Awaited<ReturnType<typeof actor>>): Prisma.PaymentWhereInput {
  return { provider: paymentProvider.name, checkoutTokenHash: owner.checkoutTokenHash, contribution: { userId: owner.userId, celebration: { slug } } };
}

function financialScope(slug: string, userId: string | null): Prisma.CelebrationWhereInput {
  const publicScope = publicCelebrationScope(slug);
  return { slug, archivedAt: null, status: 'ACTIVE', settings: { financialEnabled: true }, OR: [
    publicScope, ...(userId ? [{ visibility: 'PRIVATE' as const, members: { some: { userId } }, OR: publicScope.OR }] : []),
  ] };
}

async function hasCapacity(tx: Prisma.TransactionClient, celebrationId: string, amount: bigint, goal: bigint | null, overfunding: boolean) {
  if (overfunding || goal === null) return true;
  const { _sum } = await tx.contribution.aggregate({
    where: { celebrationId, type: 'FINANCIAL', status: { in: ['CONFIRMED', 'PARTIALLY_REFUNDED'] } }, _sum: { amount: true },
  });
  return (_sum.amount ?? 0n) + amount <= goal;
}

export async function applyPaymentEvent(tx: Prisma.TransactionClient, event: PaymentEvent) {
  const payment = await tx.payment.findFirst({
    where: { provider: paymentProvider.name, providerReference: event.reference }, select: paymentFields,
  });
  if (!payment || payment.amount.toString() !== event.amount || payment.currency !== event.currency) throw unavailable();
  const prior = await tx.paymentTransaction.findUnique({
    where: { provider_providerEventId: { provider: paymentProvider.name, providerEventId: event.id } },
    select: { paymentId: true, metadata: true },
  });
  if (prior) {
    const metadata = prior.metadata as { outcome?: string } | null;
    if (prior.paymentId !== payment.id || metadata?.outcome !== event.outcome) throw new ConflictException('شناسهٔ رویداد قبلاً استفاده شده است.');
    return present(payment);
  }
  if (payment.status !== 'PENDING') {
    if (payment.status !== event.outcome) throw new ConflictException('پرداخت قبلاً تعیین تکلیف شده است.');
    await tx.paymentTransaction.create({ data: {
      paymentId: payment.id, provider: paymentProvider.name, providerEventId: event.id, type: 'WEBHOOK',
      metadata: { outcome: event.outcome, status: payment.status, amount: event.amount, currency: event.currency },
    } });
    return present(payment);
  }
  const celebration = await tx.celebration.findUniqueOrThrow({
    where: { id: payment.contribution.celebrationId },
    select: { status: true, expiresAt: true, goalAmount: true, settings: { select: contributionSettings } },
  });
  const canCapture = event.outcome !== 'SUCCEEDED' || (celebration.status === 'ACTIVE' &&
    (!celebration.expiresAt || celebration.expiresAt > new Date()) && celebration.settings?.financialEnabled &&
    await hasCapacity(tx, payment.contribution.celebrationId, payment.amount, celebration.goalAmount, celebration.settings.overfundingEnabled));
  const status = canCapture ? event.outcome : 'FAILED';
  const updated = await tx.payment.update({ where: { id: payment.id }, data: { status }, select: publicFields });
  await tx.contribution.update({ where: { id: payment.contributionId }, data: {
    status: status === 'SUCCEEDED' ? 'CONFIRMED' : status,
  } });
  await tx.paymentTransaction.create({ data: {
    paymentId: payment.id, provider: paymentProvider.name, providerEventId: event.id,
    type: status === 'SUCCEEDED' ? 'CAPTURE' : status === 'CANCELLED' ? 'VOID' : 'VERIFICATION',
    metadata: { outcome: event.outcome, status, amount: event.amount, currency: event.currency },
  } });
  return present(updated);
}

@Controller('celebrations/:slug/payments')
export class ContributionPaymentsController {
  @Get('options')
  @Header('Cache-Control', 'private, no-store')
  async options(@Param('slug') slug: string, @Req() request: Parameters<typeof requireUser>[0]) {
    const user = cookieToken(request) ? await requireUser(request) : null;
    const celebration = await prisma.celebration.findFirst({ where: financialScope(slug, user?.id ?? null),
      select: { title: true, currency: true, settings: { select: contributionSettings } } });
    if (!celebration?.settings) throw unavailable();
    const { settings, ...summary } = celebration;
    return { ...summary, signedIn: !!user, guestAllowed: settings.guestContributionsEnabled && !settings.requireAccount,
      requireName: settings.requireName, requireEmail: settings.requireEmail, anonymousAllowed: settings.anonymousEnabled && !settings.requireName };
  }

  @Post()
  @Header('Cache-Control', 'private, no-store')
  async create(@Param('slug') slug: string, @Req() request: Parameters<typeof requireUser>[0],
    @Headers('x-gift-checkout-token') token: unknown, @Body() input: {
      requestId?: unknown; amount?: unknown; name?: unknown; email?: unknown; anonymous?: unknown;
    }) {
    const owner = await actor(request, token);
    if (typeof input?.requestId !== 'string' || !uuid.test(input.requestId) || typeof input.amount !== 'string' ||
        !/^[1-9]\d{0,17}$/.test(input.amount)) throw new BadRequestException('مبلغ یا شناسهٔ پرداخت معتبر نیست.');
    const requestId = input.requestId.toLowerCase();
    const amount = BigInt(input.amount);
    const anonymous = input.anonymous === true;
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email = typeof input.email === 'string' ? input.email.trim() : '';
    const scope = ownedPayment(slug, owner);
    return giftTransaction(async tx => {
      const previous = await tx.payment.findUnique({ where: { idempotencyKey: requestId }, select: { id: true } });
      if (previous) {
        const existing = await tx.payment.findFirst({ where: { ...scope, id: previous.id }, select: paymentFields });
        if (!existing || existing.amount !== amount || existing.contribution.anonymous !== anonymous ||
            existing.contribution.guestName !== (anonymous ? null : name || null) || existing.contribution.guestEmail !== (email || null)) {
          throw new ConflictException('شناسهٔ درخواست قبلاً برای پرداخت دیگری استفاده شده است.');
        }
        return present(existing);
      }
      const celebration = await tx.celebration.findFirst({ where: financialScope(slug, owner.userId),
        select: { id: true, currency: true, goalAmount: true, settings: { select: contributionSettings } } });
      if (!celebration?.settings) throw unavailable();
      const settings = celebration.settings;
      if (!owner.userId && (!settings.guestContributionsEnabled || settings.requireAccount)) throw new UnauthorizedException('برای مشارکت مالی وارد حساب شوید.');
      if ((anonymous && (!settings.anonymousEnabled || settings.requireName)) ||
          (settings.requireName && !name) || name.length > 100 ||
          ((settings.requireEmail || email) && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))) {
        throw new BadRequestException('اطلاعات مشارکت معتبر نیست.');
      }
      if (!await hasCapacity(tx, celebration.id, amount, celebration.goalAmount, settings.overfundingEnabled)) {
        throw new ConflictException('مبلغ از ظرفیت باقی‌ماندهٔ هدف بیشتر است.');
      }
      const id = randomUUID();
      const { reference } = paymentProvider.initiate({ id, amount, currency: celebration.currency });
      const payment = await tx.payment.create({
        data: { id, provider: paymentProvider.name, providerReference: reference, checkoutTokenHash: owner.checkoutTokenHash,
          idempotencyKey: requestId, status: 'PENDING', amount, currency: celebration.currency,
          contribution: { create: { celebrationId: celebration.id, userId: owner.userId, type: 'FINANCIAL', amount,
            anonymous, guestName: anonymous ? null : name || null, guestEmail: email || null } },
          transactions: { create: { provider: paymentProvider.name, type: 'INITIATION', metadata: { amount: amount.toString(), currency: celebration.currency } } },
        }, select: publicFields,
      });
      return present(payment);
    }, true);
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  async read(@Param('slug') slug: string, @Param('id', ParseUUIDPipe) id: string, @Req() request: Parameters<typeof requireUser>[0],
    @Headers('x-gift-checkout-token') token: unknown) {
    const owner = await actor(request, token);
    const payment = await prisma.payment.findFirst({ where: { ...ownedPayment(slug, owner), id }, select: publicFields });
    if (!payment) throw unavailable();
    return present(payment);
  }

  @Post(':id/simulate')
  @Header('Cache-Control', 'private, no-store')
  async simulate(@Param('slug') slug: string, @Param('id', ParseUUIDPipe) id: string, @Req() request: Parameters<typeof requireUser>[0],
    @Headers('x-gift-checkout-token') token: unknown, @Body() input: { outcome?: unknown }) {
    const owner = await actor(request, token);
    const outcome = input?.outcome;
    if (!paymentOutcome(outcome)) throw new BadRequestException('نتیجهٔ آزمایشی معتبر نیست.');
    return giftTransaction(async tx => {
      const payment = await tx.payment.findFirst({ where: { ...ownedPayment(slug, owner), id },
        select: { providerReference: true, amount: true, currency: true } });
      if (!payment?.providerReference) throw unavailable();
      return applyPaymentEvent(tx, simulatedPaymentProvider.simulate({ ...payment, providerReference: payment.providerReference }, outcome));
    }, true);
  }
}

@Controller('payments/webhooks/simulated')
export class PaymentWebhookController {
  @Post()
  async handle(@Body() body: unknown, @Headers('x-gift-payment-signature') signature: unknown) {
    const event = paymentProvider.verifyWebhook(body, signature);
    if (!event) throw new UnauthorizedException('امضای رویداد پرداخت معتبر نیست.');
    await giftTransaction(tx => applyPaymentEvent(tx, event), true);
    return { ok: true };
  }
}
