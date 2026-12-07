import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { designAssets } from '@gift/shared';
import { RequiresSession } from './features/auth/session.guard';

@Controller('design-assets')
@RequiresSession()
export class DesignAssetsController {
  @Get()
  list(@Query('category') category?: unknown) {
    if (category === undefined) return { schemaVersion: 1, categories: designAssets };
    if (typeof category !== 'string' || !Object.hasOwn(designAssets, category)) {
      throw new BadRequestException('دستهٔ دارایی طرح معتبر نیست.');
    }
    return { schemaVersion: 1, category, items: designAssets[category as keyof typeof designAssets] };
  }
}
