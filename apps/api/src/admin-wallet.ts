import { BadRequestException, Body, ConflictException, Controller, Get, Header, Headers, NotFoundException, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { checkWriteHeader, requireAdmin } from './admin';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

type AdminRequest = Parameters<typeof requireAdmin>[0];
const pageSize = 50;

function pageOffset(page: string | undefined) {
  if (page === undefined) return 0;
  if (!/^[1-9]\d{0,5}$/.test(page)) throw new BadRequestException();
  return (Number(page) - 1) * pageSize;
}

function pageResult<T>(rows: T[]) {
  return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

@Controller('admin/wallets')
@RequiresSession()
export class AdminWalletController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: AdminRequest, @Query('page') page?: string,
    @Query('minBalance') minBalance?: string, @Query('user') userId?: string) {
    await requireAdmin(request);
    if (minBalance !== undefined && !/^\d+$/.test(minBalance)) throw new BadRequestException();
    const min = minBalance === undefined ? undefined : BigInt(minBalance);
    const rows = await prisma.wallet.findMany({
      where: { ...(min !== undefined ? { balanceToman: { gte: min } } : {}), ...(userId ? { userId } : {}) },
      skip: pageOffset(page), take: pageSize + 1, orderBy: [{ balanceToman: 'desc' }, { userId: 'asc' }],
      select: { userId: true, balanceToman: true, user: { select: { id: true, displayName: true, email: true } } },
    });
    return pageResult(rows.map(row => ({ ...row, balanceToman: row.balanceToman.toString() })));
  }

  @Get(':userId')
  @Header('Cache-Control', 'private, no-store')
  async detail(@Req() request: AdminRequest, @Param('userId', ParseUUIDPipe) userId: string) {
    await requireAdmin(request);
    const [wallet, transfers, pending] = await Promise.all([
      prisma.wallet.findUnique({ where: { userId }, select: { userId: true, balanceToman: true } }),
      prisma.walletTransfer.findMany({
        where: { OR: [{ senderId: userId }, { recipientId: userId }] },
        orderBy: [{ createdAt: 'desc' }], take: 20,
        select: { requestId: true, senderId: true, recipientId: true, amountToman: true, createdAt: true,
          sender: { select: { user: { select: { displayName: true } } } }, recipient: { select: { user: { select: { displayName: true } } } } },
      }),
      prisma.pendingWalletGift.findMany({ where: { senderId: userId }, orderBy: [{ createdAt: 'desc' }], take: 20 }),
    ]);
    if (!wallet) throw new NotFoundException(' کیف پول یافت نشد.');
    return {
      wallet: { ...wallet, balanceToman: wallet.balanceToman.toString() },
      transfers: transfers.map(transfer => ({ ...transfer, amountToman: transfer.amountToman.toString() })),
      pending: pending.map(gift => ({ ...gift, amountToman: gift.amountToman.toString() })),
    };
  }

  @Post(':userId/adjust')
  @Header('Cache-Control', 'private, no-store')
  async adjust(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: { amount?: unknown; reason?: unknown }) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const amount = typeof body?.amount === 'string' && /^-?\d{1,18}$/.test(body.amount) ? BigInt(body.amount) : undefined;
    const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
    if (!amount || !reason || reason.length > 500) throw new BadRequestException('مبلغ و دلیل معتبر نیست.');
    return prisma.$transaction(async tx => {
      const updated = await tx.wallet.updateMany({
        where: { userId, balanceToman: { gte: amount < 0n ? -amount : 0n } },
        data: { balanceToman: { increment: amount } },
      });
      const wallet = await tx.wallet.findUnique({ where: { userId } });
      if (!wallet) throw new NotFoundException();
      if (!updated.count) throw new ConflictException();
      const previous = (wallet.balanceToman - amount).toString();
      await tx.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'WALLET_ADJUSTED', targetType: 'Wallet', targetId: userId,
        metadata: { previous, amount: amount.toString(), reason },
      } });
      return { ok: true, previous, current: wallet.balanceToman.toString() };
    });
  }

  @Post('transfers/:senderId/:requestId/void')
  @Header('Cache-Control', 'private, no-store')
  async voidTransfer(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('senderId', ParseUUIDPipe) senderId: string,
    @Param('requestId', ParseUUIDPipe) requestId: string) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const where = { senderId_requestId: { senderId, requestId } };
    await prisma.$transaction(async tx => {
      const transfer = await tx.walletTransfer.findUnique({ where });
      if (!transfer) throw new NotFoundException();
      if (!(await tx.walletTransfer.deleteMany({ where: { senderId, requestId } })).count) {
        throw new ConflictException();
      }
      const debited = await tx.wallet.updateMany({
        where: { userId: transfer.recipientId, balanceToman: { gte: transfer.amountToman } },
        data: { balanceToman: { decrement: transfer.amountToman } },
      });
      if (!debited.count) throw new ConflictException();
      await tx.wallet.update({
        where: { userId: transfer.senderId },
        data: { balanceToman: { increment: transfer.amountToman } },
      });
      await tx.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'WALLET_TRANSFER_VOIDED', targetType: 'WalletTransfer', targetId: senderId + ':' + requestId,
        metadata: { senderId, recipientId: transfer.recipientId, amount: transfer.amountToman.toString() },
      } });
    });
    return { ok: true };
  }
}
