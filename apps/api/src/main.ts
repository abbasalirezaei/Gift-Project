import 'reflect-metadata';
import { Controller, Get, Module, NotFoundException, Param } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import './database-env';
import { AuthController } from './auth';
import { AdminController } from './admin';
import { ProfileController } from './profile';
import { OwnerCelebrationsController } from './owner-celebrations';
import { prisma } from './db';
import { GuestMessagesController, acceptsGuestMessage, messageSettings } from './guest-messages';

const publicFields = {
  slug: true,
  title: true,
  description: true,
  occasion: true,
  cardTheme: true,
  beneficiary: { select: { displayName: true } },
} as const;

@Controller()
class GiftController {
  @Get('health')
  async health() {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }

  @Get('celebrations')
  list() {
    return prisma.celebration.findMany({
      where: { visibility: 'PUBLIC', status: 'ACTIVE' },
      select: publicFields,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 30,
    });
  }

  @Get('celebrations/:slug')
  async detail(@Param('slug') slug: string) {
    const celebration = await prisma.celebration.findFirst({
      where: { slug, visibility: { in: ['PUBLIC', 'UNLISTED'] }, status: 'ACTIVE' },
      select: { ...publicFields, settings: { select: messageSettings } },
    });
    if (!celebration) throw new NotFoundException();
    const { settings, ...card } = celebration;
    return { ...card, acceptsMessages: acceptsGuestMessage(settings), requiresGuestEmail: settings?.requireEmail ?? false };
  }
}

@Module({ controllers: [GiftController, AuthController, AdminController, ProfileController, OwnerCelebrationsController, GuestMessagesController] })
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://127.0.0.1:3000', credentials: true });
  app.enableShutdownHooks();
  await app.listen(Number(process.env.API_PORT ?? 4000), '127.0.0.1');
}

void bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
