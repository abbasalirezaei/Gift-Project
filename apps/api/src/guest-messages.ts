import { BadRequestException, Body, Controller, NotFoundException, Param, Post } from '@nestjs/common';
import { prisma } from './db';

export const messageSettings = {
  messageOnlyEnabled: true, guestMessagesEnabled: true, guestContributionsEnabled: true,
  privateMessagesEnabled: true, requireAccount: true, requireEmail: true,
} as const;

export function acceptsGuestMessage(settings: Record<keyof typeof messageSettings, boolean> | null) {
  return !!settings && settings.messageOnlyEnabled && settings.guestMessagesEnabled &&
    settings.guestContributionsEnabled && settings.privateMessagesEnabled && !settings.requireAccount;
}

@Controller('celebrations')
export class GuestMessagesController {
  @Post(':slug/messages')
  async send(@Param('slug') slug: string, @Body() input: { name?: unknown; text?: unknown; email?: unknown }) {
    const name = typeof input?.name === 'string' ? input.name.trim() : '';
    const text = typeof input?.text === 'string' ? input.text.trim() : '';
    if (!name || name.length > 100 || !text || text.length > 1000) throw new BadRequestException();
    return prisma.$transaction(async (tx) => {
      const celebration = await tx.celebration.findFirst({
        where: { slug, status: 'ACTIVE', visibility: { in: ['PUBLIC', 'UNLISTED'] } },
        select: { id: true, settings: { select: messageSettings } },
      });
      if (!celebration || !acceptsGuestMessage(celebration.settings)) throw new NotFoundException();
      const email = typeof input.email === 'string' ? input.email.trim() : '';
      if (celebration.settings?.requireEmail && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new BadRequestException();
      await tx.contribution.create({ data: {
        celebrationId: celebration.id, guestName: name, guestEmail: celebration.settings?.requireEmail ? email : null,
        type: 'MESSAGE_ONLY', status: 'CONFIRMED',
        message: { create: { body: text, visibility: 'PRIVATE_TO_HOST' } },
      } });
      return { ok: true };
    });
  }
}
