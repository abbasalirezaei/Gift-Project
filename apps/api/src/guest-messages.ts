import { BadRequestException, Body, Controller, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { requireUser } from './auth';
import { prisma } from './db';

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
  async send(@Param('slug') slug: string, @Body() input: { name?: unknown; text?: unknown; email?: unknown; anonymous?: unknown; visibility?: unknown },
    @Req() request: Parameters<typeof requireUser>[0]) {
    const name = typeof input?.name === 'string' ? input.name.trim() : '';
    const text = typeof input?.text === 'string' ? input.text.trim() : '';
    const anonymous = input?.anonymous === true;
    const visibility = input?.visibility ?? 'PRIVATE_TO_HOST';
    if ((!anonymous && !name) || name.length > 100 || !text || text.length > 1000 ||
      (visibility !== 'PRIVATE_TO_HOST' && visibility !== 'PUBLIC')) throw new BadRequestException();
    return prisma.$transaction(async (tx) => {
      const celebration = await tx.celebration.findFirst({
        where: { slug, status: 'ACTIVE', visibility: { in: ['PUBLIC', 'UNLISTED'] } },
        select: { id: true, settings: { select: messageSettings } },
      });
      if (!celebration?.settings?.messageOnlyEnabled) throw new NotFoundException();
      const settings = celebration.settings;
      const userId = acceptsGuestMessage(settings) ? undefined : (await requireUser(request)).id;
      if ((anonymous && (!settings.anonymousEnabled || settings.requireName)) ||
        (visibility === 'PRIVATE_TO_HOST' && !settings.privateMessagesEnabled)) throw new BadRequestException();
      const email = typeof input.email === 'string' ? input.email.trim() : '';
      if (celebration.settings?.requireEmail && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new BadRequestException();
      await tx.contribution.create({ data: {
        celebrationId: celebration.id, userId, anonymous, guestName: anonymous ? null : name, guestEmail: settings.requireEmail ? email : null,
        type: 'MESSAGE_ONLY', status: 'CONFIRMED',
        message: { create: { body: text, visibility } },
      } });
      return { ok: true };
    });
  }
}
