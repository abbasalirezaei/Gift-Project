import { BadRequestException, Body, Controller, Header, HttpCode, NotFoundException, Param, Post } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { publicCelebrationScope } from './celebration-presentation';
import { prisma } from './db';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

@Controller('celebrations/:slug/views')
export class CelebrationViewsController {
  @Post()
  @HttpCode(204)
  @Header('Cache-Control', 'private, no-store')
  async record(@Param('slug') slug: string, @Body() input: { viewId?: unknown; visitorId?: unknown }) {
    const { viewId, visitorId } = input ?? {};
    if (typeof viewId !== 'string' || !uuid.test(viewId) ||
      (visitorId != null && (typeof visitorId !== 'string' || !uuid.test(visitorId)))) {
      throw new BadRequestException('شناسهٔ بازدید معتبر نیست.');
    }
    const celebration = await prisma.celebration.findFirst({ where: publicCelebrationScope(slug), select: { id: true } });
    if (!celebration) throw new NotFoundException('جشن پیدا نشد.');
    const visitorHash = typeof visitorId === 'string'
      ? createHash('sha256').update(`${celebration.id}:${visitorId.toLowerCase()}`).digest('hex') : null;
    await prisma.celebrationPageView.createMany({
      data: [{ celebrationId: celebration.id, id: viewId.toLowerCase(), visitorHash }], skipDuplicates: true,
    });
  }
}

export async function countCelebrationViews(celebrationId: string) {
  const [counts] = await prisma.$queryRaw<{ total: bigint; uniqueBrowsers: bigint }[]>`
    SELECT COUNT(*) AS total, COUNT(DISTINCT "visitorHash") AS "uniqueBrowsers"
    FROM "CelebrationPageView" WHERE "celebrationId" = ${celebrationId}::uuid
  `;
  return { total: counts.total.toString(), uniqueBrowsers: counts.uniqueBrowsers.toString() };
}
