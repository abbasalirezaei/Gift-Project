import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { ArgumentsHost, Catch, Controller, ExceptionFilter, Get, HttpException, Module, NotFoundException, Param, Query } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';

import './database-env';
import { validateEnvironment } from './database-env';
import { prisma } from './db';
import { acceptsGuestMessage, messageSettings } from './guest-messages';
import { giftSettings, giftSummary } from './gift-summary';
import { logger } from './logger';
import { QueueLifecycle } from './queue-lifecycle';
import { CelebrationExpiryJob } from './celebration-lifecycle';
import { appearanceField, listPinnedMessages, listPresentationMessages, publicCelebrationScope, withDisplayMode } from './celebration-presentation';
import { readCardDocument } from './card-document';
import { visibleBoard } from './design-publication';
import { AuthModule } from './features/auth/auth.module';
import { AdminModule } from './features/admin/admin.module';
import { CelebrationsModule } from './features/celebrations/celebrations.module';
import { ProfileModule } from './features/profile/profile.module';
import { TemplatesModule } from './features/templates/templates.module';

function logPath(url: string) {
  return url.split('?')[0].replace(/^\/api\/recipient(?:\/.*)?$/i, '/api/recipient/[redacted]');
}

@Catch()
class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const request = context.getRequest<{ method: string; url: string }>();
    const response = context.getResponse<{ status(code: number): { json(body: unknown): void } }>();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const body = exception instanceof HttpException ? exception.getResponse() : 'Internal server error';
    if (status >= 500) logger.error({ err: exception, method: request.method, path: logPath(request.url), status }, 'request failed');
    response.status(status).json(typeof body === 'string' ? { statusCode: status, message: body } : body);
  }
}

const publicFields = {
  slug: true,
  title: true,
  description: true,
  occasion: true,
  cardTheme: true,
  coverId: true,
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
      where: { ...publicCelebrationScope(), visibility: 'PUBLIC' },
      select: publicFields,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 30,
    });
  }

  @Get(['celebrations/:slug', 'celebrations/by-slug/:slug'])
  async detail(@Param('slug') slug: string) {
    const scope = publicCelebrationScope(slug);
    const celebration = await prisma.celebration.findFirst({
      where: scope,
      select: { ...publicFields, ...appearanceField, goalAmount: true, currency: true,
        cardDocument: { select: { publishedDocument: true } }, boardDocument: { select: { publishedDocument: true } },
        scheduledDelivery: { select: { status: true, thanksText: true } },
        settings: { select: { ...messageSettings, ...giftSettings } } },
    });
    if (!celebration) throw new NotFoundException();
    const { settings, goalAmount, currency, cardDocument, boardDocument, scheduledDelivery, ...card } = celebration;
    const presentation = withDisplayMode(card);
    const publishedDesign = presentation.displayMode === 'BOARD'
      ? boardDocument?.publishedDocument && { kind: 'BOARD', document: visibleBoard(boardDocument.publishedDocument) }
      : cardDocument?.publishedDocument && { kind: 'CARD', document: readCardDocument(cardDocument.publishedDocument) };
    return {
      ...presentation,
      publishedDesign: publishedDesign ?? null,
      thanks: scheduledDelivery?.status === 'SENT' ? scheduledDelivery.thanksText : null,
      gifts: await giftSummary(scope, settings, currency, goalAmount),
      messagePage: await listPresentationMessages(scope, 'public'),
      acceptsMessages: acceptsGuestMessage(settings), requiresGuestEmail: settings?.requireEmail ?? false,
      memberMessages: settings?.messageOnlyEnabled ?? false,
      allowsAnonymous: !!settings?.anonymousEnabled && !settings.requireName,
      allowsPrivate: settings?.privateMessagesEnabled ?? false,
    };
  }

  @Get('celebrations/:slug/messages')
  async messages(@Param('slug') slug: string, @Query('cursor') cursor?: string) {
    const scope = publicCelebrationScope(slug);
    if (!await prisma.celebration.findFirst({ where: scope, select: { id: true } })) throw new NotFoundException();
    return listPresentationMessages(scope, 'public', cursor);
  }

  @Get('celebrations/:slug/wall')
  async wall(@Param('slug') slug: string, @Query('cursor') cursor?: string) {
    const page = await this.messages(slug, cursor);
    return { ...page, pinned: cursor ? [] : await listPinnedMessages(publicCelebrationScope(slug)) };
  }
}

@Module({
  imports: [AuthModule, AdminModule, CelebrationsModule, ProfileModule, TemplatesModule],
  controllers: [GiftController],
  providers: [QueueLifecycle, CelebrationExpiryJob],
})
class AppModule {}

export async function createApiApp(environment = validateEnvironment(), requestLimit = 600) {
  const app = await NestFactory.create(AppModule);
  app.use(helmet({ strictTransportSecurity: environment.nodeEnv === 'production' ? undefined : false }));
  if (environment.nodeEnv !== 'production') {
    app.use('/api/docs', (_request: unknown, response: { removeHeader(name: string): void }, next: () => void) => {
      response.removeHeader('Content-Security-Policy');
      next();
    });
  }
  app.setGlobalPrefix('api');
  if (environment.nodeEnv !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Gift Project API')
      .setDescription('OpenAPI documentation for the Gift Project API.')
      .setVersion('1.0.0')
      .addCookieAuth('gift_session', { type: 'apiKey', in: 'cookie' }, 'session-cookie')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, { jsonDocumentUrl: 'api/openapi.json' });
  }
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalPipes(new ValidationPipe({ validationError: { target: false, value: false } }));
  app.enableCors({ origin: environment.webOrigin, credentials: true });
  app.enableShutdownHooks();
  app.use((request: { method: string; url: string }, response: { on(event: string, listener: () => void): void; setHeader(name: string, value: string): void; statusCode: number }, next: () => void) => {
    const startedAt = Date.now();
    const requestId = randomUUID();
    response.setHeader('x-request-id', requestId);
    const path = logPath(request.url);
    response.on('finish', () => logger.info({ requestId, method: request.method, path, status: response.statusCode, durationMs: Date.now() - startedAt }, 'request completed'));
    next();
  });
  app.use(rateLimit({
    windowMs: 60_000,
    limit: requestLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { statusCode: 429, message: 'درخواست‌های زیادی ثبت شده است. کمی بعد تلاش کنید.' },
  }));
  return app;
}

async function bootstrap() {
  const environment = validateEnvironment();
  const app = await createApiApp(environment);
  await app.listen(environment.apiPort, '127.0.0.1');
  app.get(QueueLifecycle).start();
}

if (require.main === module) void bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
