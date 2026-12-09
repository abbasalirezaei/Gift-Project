import { BadRequestException, Body, Controller, Get, Header, Headers, Post, Req } from '@nestjs/common';
import { checkWriteHeader, requireAdmin } from './admin';
import { publicRegistrationEnabled, registrationSettingKey } from './auth';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

@Controller('admin/system-settings')
@RequiresSession()
export class SystemSettingsController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: Parameters<typeof requireAdmin>[0]) {
    await requireAdmin(request);
    return { publicRegistration: await publicRegistrationEnabled() };
  }

  @Post()
  async write(@Req() request: Parameters<typeof requireAdmin>[0], @Headers('x-gift-admin-action') marker: string | undefined,
    @Body() body: { publicRegistration?: unknown; confirmed?: unknown } | undefined) {
    checkWriteHeader(marker);
    const actor = await requireAdmin(request);
    const enabled = body?.publicRegistration;
    if (typeof enabled !== 'boolean' || body?.confirmed !== true) throw new BadRequestException();
    await prisma.$transaction([
      prisma.systemSetting.upsert({ where: { key: registrationSettingKey }, create: { key: registrationSettingKey, enabled }, update: { enabled } }),
      prisma.adminAuditLog.create({ data: {
        actorId: actor.id, action: 'SYSTEM_SETTING_CHANGED', targetType: 'SystemSetting',
        targetId: registrationSettingKey, metadata: { enabled },
      } }),
    ]);
    return { ok: true };
  }
}
