import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { designAssets } from '@gift/shared';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

@Controller('design-assets')
@RequiresSession()
export class DesignAssetsController {
  @Get()
  async list(@Query('category') category?: unknown) {
    if (category !== undefined && (typeof category !== 'string' || !Object.hasOwn(designAssets, category))) {
      throw new BadRequestException('دستهٔ دارایی طرح معتبر نیست.');
    }
    const disabled = new Set((await prisma.disabledDesignAsset.findMany()).map(row => row.category + '/' + row.assetId));
    const categories = Object.fromEntries(Object.entries(designAssets).map(([key, entries]) => [
      key, entries.filter(asset => !disabled.has(key + '/' + asset.id)),
    ]));
    return typeof category === 'string'
      ? { schemaVersion: 1, category, items: categories[category] }
      : { schemaVersion: 1, categories };
  }
}
