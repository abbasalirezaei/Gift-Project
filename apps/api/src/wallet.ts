import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { normalizeEmail, requireUser } from './auth';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { giftTransaction } from './gift-transaction';
import type { Prisma } from '@prisma/client';
import { claimPendingGifts, openingBalance, refundPendingGift } from './wallet-gifts';

type Request = Parameters<typeof requireUser>[0];
export type WalletInput = { recipient?: unknown; amount?: unknown; requestId?: unknown };

@Controller('account/wallet')
@RequiresSession()
export class WalletController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async read(@Req() request: Request) {
    const user = await requireUser(request);
    const [wallet, rows, reservations, account] = await prisma.$transaction([
      prisma.wallet.findUnique({ where: { userId: user.id }, select: { balanceToman: true } }),
      prisma.walletTransfer.findMany({
        where: { OR: [{ senderId: user.id }, { recipientId: user.id }] },
        orderBy: [{ createdAt: 'desc' }, { senderId: 'asc' }, { requestId: 'asc' }], take: 20,
        select: { senderId: true, requestId: true, amountToman: true, createdAt: true },
      }),
      prisma.pendingWalletGift.findMany({ where: { senderId: user.id }, orderBy: { createdAt: 'desc' }, take: 20,
        select: { requestId: true, email: true, amountToman: true, expiresAt: true, claimedAt: true, refundedAt: true } }),
      prisma.user.findFirst({ where: { id: user.id, emailVerifiedAt: { not: null } }, select: { email: true } }),
    ], { isolationLevel: 'RepeatableRead' });
    return {
      balanceToman: (wallet?.balanceToman ?? openingBalance()).toString(),
      testCredit: process.env.NODE_ENV !== 'production',
      items: rows.map(row => ({ id: row.senderId + '/' + row.requestId, direction: row.senderId === user.id ? 'sent' : 'received',
        amountToman: row.amountToman.toString(), createdAt: row.createdAt })),
      reservations: reservations.map(row => ({ ...row, amountToman: row.amountToman.toString() })),
      claimable: !!account?.email && !!await prisma.pendingWalletGift.findFirst({
        where: { email: account.email, senderId: { not: user.id }, claimedAt: null, refundedAt: null, expiresAt: { gt: new Date() } },
        select: { requestId: true },
      }),
    };
  }

  @Post('transfer')
  @Header('Cache-Control', 'private, no-store')
  async transfer(@Req() request: Request, @Body() input?: WalletInput) {
    const user = await requireUser(request);
    return giftTransaction(tx => transferWallet(tx, user.id, input), true);
  }

  @Post('claim')
  async claim(@Req() request: Request) {
    const user = await requireUser(request);
    return giftTransaction(async tx => {
      const account = await tx.user.findFirst({ where: { id: user.id, emailVerifiedAt: { not: null }, deletedAt: null, blockedAt: null },
        select: { email: true } });
      return { count: account?.email ? await claimPendingGifts(tx, user.id, account.email) : 0 };
    }, true);
  }

  @Post('pending/:id/cancel')
  async cancel(@Req() request: Request, @Param('id', ParseUUIDPipe) requestId: string) {
    const user = await requireUser(request);
    if (!await giftTransaction(tx => refundPendingGift(tx, user.id, requestId, new Date()), true)) throw new ConflictException();
    return { ok: true };
  }
}

export async function transferWallet(tx: Prisma.TransactionClient, senderId: string, input?: WalletInput) {
    const { recipient, amount, requestId } = input ?? {};
    if (typeof requestId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(requestId)
      || typeof amount !== 'string' || !/^[1-9]\d{0,14}$/.test(amount)
      || typeof recipient !== 'string') throw new BadRequestException();
    const amountToman = BigInt(amount);
    const target = recipient.trim();
    const phone = target.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) - (digit >= '۰' ? 0x06f0 : 0x0660)))
      .replace(/[\s-]/g, '');
    const localPhone = /^(?:\+98|0098)9\d{9}$/.test(phone) ? '0' + phone.slice(-10) : phone;
    const email = /^09\d{9}$/.test(localPhone) ? null : normalizeEmail(target);
    const recipientIdentity = email === null
      ? { phone: { in: [localPhone, '+98' + localPhone.slice(1), '0098' + localPhone.slice(1)] } }
      : { email, emailVerifiedAt: { not: null } };
    const key = { senderId, requestId: requestId.toLowerCase() };
      const reservation = await tx.pendingWalletGift.findUnique({ where: { senderId_requestId: key } });
      if (reservation) {
        if (reservation.email !== email || reservation.amountToman !== amountToman || reservation.refundedAt) throw new ConflictException();
        return { ok: true, pending: !reservation.claimedAt };
      }
      const matches = await tx.user.findMany({ where: { ...recipientIdentity, deletedAt: null, blockedAt: null },
        take: 2, select: { id: true } });
      if (matches.length > 1 || (!matches.length && !email)) throw new NotFoundException();
      const recipientId = matches[0]?.id;
      if (recipientId === senderId) throw new BadRequestException();
      const previous = await tx.walletTransfer.findUnique({ where: { senderId_requestId: key } });
      if (previous) {
        if (previous.recipientId !== recipientId || previous.amountToman !== amountToman) throw new ConflictException();
        return { ok: true, pending: false };
      }
      for (const userId of (recipientId ? [senderId, recipientId] : [senderId]).sort()) {
        await tx.wallet.upsert({ where: { userId }, update: {}, create: { userId, balanceToman: openingBalance() } });
      }
      const debit = await tx.wallet.updateMany({ where: { userId: senderId, balanceToman: { gte: amountToman } },
        data: { balanceToman: { decrement: amountToman } } });
      if (!debit.count) throw new BadRequestException({ code: 'INSUFFICIENT_BALANCE', message: 'موجودی کیف پول کافی نیست.' });
      if (!recipientId && email) {
        const sender = await tx.user.findUniqueOrThrow({ where: { id: senderId }, select: { displayName: true, email: true } });
        if (sender.email === email) throw new BadRequestException();
        if (await tx.pendingWalletGift.count({ where: { senderId, claimedAt: null, refundedAt: null } }) >= 20) {
          throw new BadRequestException({ code: 'PENDING_GIFT_LIMIT', message: 'تعداد هدیه‌های در انتظار به سقف رسیده است.' });
        }
        await tx.pendingWalletGift.create({ data: { ...key, email, amountToman, expiresAt: new Date(Date.now() + 14 * 86_400_000) } });
        const amountLabel = new Intl.NumberFormat('fa-IR').format(amountToman);
        const origin = new URL(process.env.WEB_ORIGIN ?? 'http://127.0.0.1:3000');
        const register = new URL('/register', origin);
        await tx.notification.create({ data: { userId: senderId, type: 'PAYMENT', visible: false, payload: { giftRequestId: key.requestId },
          deliveries: { create: { channel: 'EMAIL', recipientEmail: email,
            recipientMessage: `«${sender.displayName}» برای شما ${amountLabel} تومان هدیه فرستاده است. برای دریافت، ظرف ۱۴ روز در هم‌هدیه با همین ایمیل ثبت‌نام و آن را تأیید کنید.\n${register}` } } } });
        return { ok: true, pending: true };
      }
      if (!recipientId) throw new NotFoundException();
      await tx.wallet.update({ where: { userId: recipientId }, data: { balanceToman: { increment: amountToman } } });
      await tx.walletTransfer.create({ data: { ...key, recipientId, amountToman } });
      return { ok: true, pending: false };
}
