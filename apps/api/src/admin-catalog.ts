import { BadRequestException, Body, Controller, Get, Header, Headers, Post, Req } from '@nestjs/common';
import { Occasion } from '@prisma/client';
import { designAssets } from '@gift/shared';
import { checkWriteHeader, requireAdmin } from './admin';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

type AdminRequest = Parameters<typeof requireAdmin>[0];

@Controller('admin/catalog')
@RequiresSession()
export class AdminCatalogController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: AdminRequest) {
    await requireAdmin(request);
    const [disabled, occasions] = await Promise.all([
      prisma.disabledDesignAsset.findMany(),
      prisma.occasionCategory.findMany({ orderBy: [{ locale: 'asc' }, { sortOrder: 'asc' }, { slug: 'asc' }] }),
    ]);
    const disabledKeys = new Set(disabled.map(row => row.category + '/' + row.assetId));
    const assets = Object.entries(designAssets).flatMap(([category, entries]) => entries.map(({ id, label }) => ({
      category, id, label, active: !disabledKeys.has(category + '/' + id),
    })));
    return { assets, occasions };
  }

  @Post('assets')
  async changeAsset(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string | undefined,
    @Body() body: { category?: string; id?: string; active?: boolean } | undefined) {
    checkWriteHeader(marker);
    const actor = await requireAdmin(request);
    const { category, id, active } = body ?? {};
    if (typeof category !== 'string' || !Object.hasOwn(designAssets, category)
      || typeof id !== 'string' || typeof active !== 'boolean'
      || !designAssets[category as keyof typeof designAssets].some(asset => asset.id === id)) {
      throw new BadRequestException();
    }
    const entry = { category, assetId: id };
    await prisma.$transaction([
      active ? prisma.disabledDesignAsset.deleteMany({ where: entry })
        : prisma.disabledDesignAsset.upsert({ where: { category_assetId: entry }, update: {}, create: entry }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'DESIGN_ASSET_AVAILABILITY', targetType: 'DesignAsset',
        targetId: category + '/' + id, metadata: { active },
      } }),
    ]);
    return { ok: true };
  }

  @Post('occasions')
  async saveOccasion(@Req() request: AdminRequest, @Headers('x-gift-admin-action') marker: string | undefined,
    @Body() body: { slug?: string; locale?: string; name?: string; occasion?: Occasion; sortOrder?: number; isActive?: boolean } | undefined) {
    checkWriteHeader(marker);
    const actor = await requireAdmin(request);
    const { slug, locale, name, occasion, sortOrder, isActive } = body ?? {};
    if (typeof slug !== 'string' || slug.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
      || (locale !== 'fa-IR' && locale !== 'en-US') || typeof name !== 'string' || !name.trim() || name.trim().length > 120
      || !occasion || !Object.values(Occasion).includes(occasion)
      || typeof sortOrder !== 'number' || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10_000
      || typeof isActive !== 'boolean') throw new BadRequestException();
    const fields = { name: name.trim(), occasion, sortOrder, isActive };
    await prisma.$transaction(async tx => {
      const row = await tx.occasionCategory.upsert({
        where: { locale_slug: { locale, slug } }, create: { locale, slug, ...fields }, update: fields,
      });
      await tx.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'OCCASION_CATEGORY_SAVE', targetType: 'OccasionCategory',
        targetId: row.id, metadata: { locale, slug, ...fields },
      } });
    });
    return { ok: true };
  }
}
