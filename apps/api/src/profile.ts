import { BadRequestException, Body, Controller, Post, Req } from '@nestjs/common';
import { requireUser } from './auth';
import { prisma } from './db';

@Controller('account')
export class ProfileController {
  @Post('profile')
  async update(@Req() request: Parameters<typeof requireUser>[0], @Body() body: { displayName?: unknown }) {
    const user = await requireUser(request);
    const name = typeof body?.displayName === 'string' ? body.displayName.trim() : '';
    if (!name || name.length > 100) throw new BadRequestException('نام باید بین ۱ تا ۱۰۰ نویسه باشد.');
    return prisma.user.update({
      where: { id: user.id },
      data: { displayName: name },
      select: { displayName: true },
    });
  }
}
