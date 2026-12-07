import { BadRequestException, Body, ConflictException, Controller, NotFoundException, Post, Req } from '@nestjs/common';
import { requireUser } from './auth';
import { publicCelebrationScope, publicMessageScope } from './celebration-presentation';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const types = ['SPAM', 'ABUSE', 'INAPPROPRIATE_CONTENT', 'PRIVACY_VIOLATION', 'OTHER'] as const;

@Controller('reports')
@RequiresSession()
export class ReportsController {
  @Post()
  async submit(@Req() request: Parameters<typeof requireUser>[0], @Body() input: {
    slug?: unknown; contributionId?: unknown; requestId?: unknown; type?: unknown; details?: unknown;
  }) {
    const user = await requireUser(request);
    const { slug, contributionId, requestId } = input ?? {};
    const type = types.find(value => value === input?.type);
    const details = typeof input?.details === 'string' ? input.details.trim() : '';
    if (typeof slug !== 'string' || !slug || slug.length > 200 ||
      typeof contributionId !== 'string' || !uuid.test(contributionId) ||
      typeof requestId !== 'string' || !uuid.test(requestId) || !type || details.length > 1000) {
      throw new BadRequestException('اطلاعات گزارش معتبر نیست.');
    }

    return prisma.$transaction(async tx => {
      const target = await tx.contributionMessage.findFirst({
        where: { contributionId, ...publicMessageScope,
          contribution: { status: 'CONFIRMED', celebration: publicCelebrationScope(slug) } },
        select: { id: true },
      });
      if (!target) throw new NotFoundException('این پیام برای گزارش در دسترس نیست.');
      const data = { id: requestId.toLowerCase(), messageId: target.id, reporterId: user.id, type, details: details || null };
      const result = await tx.moderationReport.createMany({ data: [data], skipDuplicates: true });
      if (!result.count && !await tx.moderationReport.findFirst({ where: data, select: { id: true } })) {
        throw new ConflictException('این شناسه قبلاً برای گزارش دیگری استفاده شده است.');
      }
      return { ok: true };
    });
  }
}
