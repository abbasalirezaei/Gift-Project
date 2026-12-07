import { BadRequestException, Body, ConflictException, Controller, Header, NotFoundException, Param, Post, Req, UnauthorizedException } from '@nestjs/common';
import { messageStyle } from '@gift/shared';
import { cookieToken, requireUser } from './auth';
import { prisma } from './db';
import { lockOwnedMedia } from './media-ownership';
import { publicCelebrationScope } from './celebration-presentation';

export const messageSettings = {
  messageOnlyEnabled: true, guestMessagesEnabled: true, anonymousEnabled: true, requireName: true,
  privateMessagesEnabled: true, requireAccount: true, requireEmail: true,
} as const;

export function acceptsGuestMessage(settings: Record<keyof typeof messageSettings, boolean> | null) {
  return !!settings && settings.messageOnlyEnabled && settings.guestMessagesEnabled &&
    !settings.requireAccount;
}

@Controller('celebrations')
export class GuestMessagesController {
  @Post(':slug/messages')
  @Header('Cache-Control', 'private, no-store')
  async send(@Param('slug') slug: string, @Body() input: { name?: unknown; text?: unknown; email?: unknown; anonymous?: unknown; visibility?: unknown; kind?: unknown; color?: unknown; font?: unknown; requestId?: unknown; mediaId?: unknown },
    @Req() request: Parameters<typeof requireUser>[0]) {
    const name = typeof input?.name === 'string' ? input.name.trim() : '';
    const text = typeof input?.text === 'string' ? input.text.trim() : '';
    const anonymous = input?.anonymous === true;
    const visibility = input?.visibility ?? 'PRIVATE_TO_HOST';
    const kind = input?.kind ?? 'MESSAGE';
    const isSignature = kind === 'SIGNATURE';
    const style = messageStyle(input?.color ?? 'ink', input?.font ?? 'standard');
    const requestId = input?.requestId;
    if (requestId !== undefined && (typeof requestId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(requestId))) {
      throw new BadRequestException('شناسهٔ درخواست معتبر نیست.');
    }
    if ((!anonymous && !name) || name.length > 100 || (!isSignature && !text) || text.length > 1000 ||
      (kind !== 'MESSAGE' && !isSignature) || (isSignature && anonymous) || !style ||
      (visibility !== 'PRIVATE_TO_HOST' && visibility !== 'PUBLIC')) throw new BadRequestException('اطلاعات پیام یا امضا معتبر نیست.');
    return prisma.$transaction(async (tx) => {
      const celebration = await tx.celebration.findFirst({
        where: publicCelebrationScope(slug),
        select: { id: true, design: { select: { displayMode: true } }, settings: { select: messageSettings } },
      });
      if (!celebration?.settings?.messageOnlyEnabled || (isSignature && celebration.design?.displayMode === 'BOARD')) {
        throw new NotFoundException('این جشن در حال حاضر پیام یا امضا نمی‌پذیرد.');
      }
      const settings = celebration.settings;
      const guestAllowed = acceptsGuestMessage(settings);
      const user = !guestAllowed || (request && cookieToken(request)) ? await requireUser(request).catch((error: unknown) => {
        if (guestAllowed && error instanceof UnauthorizedException) return undefined;
        throw error;
      }) : undefined;
      if ((anonymous && (!settings.anonymousEnabled || settings.requireName)) ||
        (visibility === 'PRIVATE_TO_HOST' && !settings.privateMessagesEnabled)) throw new BadRequestException('این گزینه برای جشن فعال نیست.');
      const email = typeof input.email === 'string' ? input.email.trim() : '';
      if (settings.requireEmail && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new BadRequestException('ایمیل معتبر نیست.');
      const contribution = {
        celebrationId: celebration.id, userId: user?.id ?? null, anonymous, guestName: anonymous ? null : name,
        guestEmail: settings.requireEmail ? email : null, type: 'MESSAGE_ONLY' as const, status: 'CONFIRMED' as const,
      };
      if (input.mediaId != null && anonymous) throw new BadRequestException('پیام ناشناس نمی‌تواند تصویر پیوست داشته باشد.');
      if (input.mediaId != null && !user) throw new UnauthorizedException('برای پیوست تصویر وارد حساب شوید.');
      const mediaId = input.mediaId != null && user ? await lockOwnedMedia(tx, input.mediaId, user.id) : null;
      const message = { body: text, visibility, isSignature, ...style, mediaId } as const;
      if (requestId) {
        const id = requestId.toLowerCase();
        const created = await tx.contribution.createMany({ data: [{ ...contribution, id }], skipDuplicates: true });
        if (created.count) {
          await tx.contributionMessage.create({ data: { contributionId: id, ...message } });
        } else if (!await tx.contribution.findFirst({
          where: { id, ...contribution, message: { is: message } }, select: { id: true },
        })) {
          throw new ConflictException('شناسهٔ درخواست قبلاً برای پیام دیگری استفاده شده است.');
        }
      } else {
        await tx.contribution.create({ data: { ...contribution, message: { create: message } } });
      }
      return { ok: true };
    });
  }
}
