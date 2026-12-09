import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Header, NotFoundException, Param, Post, Query, Req } from '@nestjs/common';
import { Occasion, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { cardFonts } from '@gift/shared';
import { readAppearance } from './appearance';
import { requireUser } from './auth';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { collectedGiftStatuses, giftSettings, giftSummary, refundedGiftAmount } from './gift-summary';
import { defaultOptions, optionFlags, optionSettings, validOptions } from './creation-options';
import { findCreationQuote, purchaseKey, simulatedCheckoutEnabled, verifyCreationCheckout, type Checkout } from './creation-billing';
import { appearanceField, displayModeField, listPresentationMessages, managedCelebrationScope, managementMembership, ownedCelebrationScope, readDisplayMode, withDisplayMode } from './celebration-presentation';
import { visibleBoard } from './design-publication';
import { readCardDocument } from './card-document';

const fields = {
  slug: true,
  title: true,
  description: true,
  occasion: true,
  cardTheme: true,
  status: true,
  visibility: true,
  beneficiary: { select: { displayName: true } },
} as const;

function readText(value: unknown, label: string, limit: number) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > limit) {
    throw new BadRequestException(`${label} باید حداکثر ${limit} کاراکتر باشد.`);
  }
  return value.trim();
}

function readCardTheme(value: unknown) {
  if (value === undefined) return undefined;
  if (value === 'HELLO_BABY' || value === 'TAZHIB' || value === 'HAFT_RANG' || value === 'GOL_MORGH') return value;
  throw new BadRequestException('طرح کارت معتبر نیست.');
}

@Controller('owner/celebrations')
@RequiresSession()
export class OwnerCelebrationsController {
  @Get('finalisation/quote')
  @Header('Cache-Control', 'private, no-store')
  async quote(@Req() request: Parameters<typeof requireUser>[0], @Query('plan') plan?: string) {
    await requireUser(request);
    if (plan !== 'CLASSIC' && plan !== 'PREMIUM') throw new BadRequestException();
    return { quote: await findCreationQuote(prisma, plan) };
  }

  @Get(':slug/checkout')
  @Header('Cache-Control', 'private, no-store')
  async checkoutDetail(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    const celebration = await prisma.celebration.findFirst({
      where: ownedCelebrationScope(slug, user.id), select: { title: true },
    });
    if (!celebration) throw new NotFoundException();
    const purchase = await prisma.planPurchase.findFirst({
      where: { idempotencyKey: purchaseKey(slug), userId: user.id },
      select: { currency: true, amount: true, status: true, plan: { select: { name: true } } },
    });
    return { title: celebration.title, purchase: purchase && {
      ...purchase, amount: purchase.amount.toString(), testCheckout: simulatedCheckoutEnabled(),
    } };
  }

  @Post(':slug/upgrade')
  async upgrade(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { amount?: unknown; currency?: unknown }) {
    const user = await requireUser(request);
    return prisma.$transaction(async (tx) => {
      const ownerCard = await tx.celebration.findFirst({ where: ownedCelebrationScope(slug, user.id), select: { id: true } });
      if (!ownerCard) throw new NotFoundException();
      const quote = await verifyCreationCheckout(tx, 'PREMIUM', {
        checkout: 'LATER', amount: body?.amount, currency: body?.currency,
      });
      if (!quote.id) throw new ConflictException();
      const free = quote.amount === '0';
      const purchase = await tx.planPurchase.upsert({
        where: { idempotencyKey: purchaseKey(slug) }, update: {},
        create: { userId: user.id, planId: quote.id, idempotencyKey: purchaseKey(slug),
          amount: BigInt(quote.amount), currency: quote.currency, status: free ? 'ACTIVE' : 'PENDING',
          startsAt: free ? new Date() : null },
        select: { userId: true, status: true },
      });
      if (purchase.userId !== user.id || !['ACTIVE', 'PENDING'].includes(purchase.status)) throw new ConflictException();
      return { status: purchase.status };
    });
  }

  @Post(':slug/checkout')
  async settleCheckout(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    return prisma.$transaction(async (tx) => {
      if (!await tx.celebration.findFirst({ where: ownedCelebrationScope(slug, user.id), select: { id: true } })) {
        throw new NotFoundException();
      }
      const where = { idempotencyKey: purchaseKey(slug), userId: user.id };
      const purchase = await tx.planPurchase.findFirst({ where, select: { status: true, amount: true } });
      if (!purchase) throw new NotFoundException();
      if (purchase.status === 'ACTIVE') return { ok: true };
      if (purchase.status !== 'PENDING' || (purchase.amount > 0n && !simulatedCheckoutEnabled())) {
        throw new ConflictException('پرداخت در دسترس نیست.');
      }
      await tx.planPurchase.updateMany({ where: { ...where, status: 'PENDING' },
        data: { status: 'ACTIVE', startsAt: new Date() } });
      return { ok: true };
    });
  }

  @Get('dashboard/upcoming')
  @Header('Cache-Control', 'private, no-store')
  async upcoming(@Req() request: Parameters<typeof requireUser>[0]) {
    const user = await requireUser(request);
    return prisma.occasionReminder.findMany({
      where: { userId: user.id, status: 'SCHEDULED', remindAt: { gte: new Date() } },
      select: { id: true, recipientName: true, occasion: true, remindAt: true },
      orderBy: [{ remindAt: 'asc' }, { id: 'asc' }], take: 10,
    });
  }

  @Get(':slug')
  @Header('Cache-Control', 'private, no-store')
  async detail(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    const scope = { slug, ...managementMembership(user.id) };
    const celebration = await prisma.celebration.findFirst({
      where: scope,
      select: {
        ...fields, ...appearanceField, coverId: true, expiresAt: true, archivedAt: true, createdAt: true, updatedAt: true,
        goalAmount: true, currency: true, settings: { select: giftSettings },
        cardDocument: { select: { publishedDocument: true } }, boardDocument: { select: { publishedDocument: true } },
        members: { where: { userId: user.id }, select: { role: true } },
        _count: { select: { contributions: { where: { status: 'CONFIRMED' } } } },
      },
    });
    if (!celebration) throw new NotFoundException();
    const { settings, currency, goalAmount, members, _count, cardDocument, boardDocument, ...card } = celebration;
    const presentation = withDisplayMode(card);
    const publishedDesign = presentation.displayMode === 'BOARD'
      ? boardDocument?.publishedDocument && { kind: 'BOARD', document: visibleBoard(boardDocument.publishedDocument) }
      : cardDocument?.publishedDocument && { kind: 'CARD', document: readCardDocument(cardDocument.publishedDocument) };
    const [messagePage, messageCount, gifts, recipientMessages, recipientGifts] = await Promise.all([
      listPresentationMessages(scope, 'owner'),
      prisma.contribution.count({ where: { celebration: scope, status: 'CONFIRMED', message: { is: { moderationStatus: 'VISIBLE', removedByHostAt: null } } } }),
      giftSummary(scope, settings, currency, goalAmount, true),
      listPresentationMessages(scope, 'public'),
      giftSummary(scope, settings, currency, goalAmount),
    ]);
    return { ...presentation, messagePage, messageCount, gifts,
      managementRole: members[0]?.role, contributionCount: _count.contributions,
      recipientPreview: { messagePage: recipientMessages, gifts: recipientGifts, publishedDesign: publishedDesign ?? null } };
  }

  @Get(':slug/messages')
  @Header('Cache-Control', 'private, no-store')
  async messages(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Query('cursor') cursor?: string, @Query('audience') audience?: string) {
    const user = await requireUser(request);
    if (audience !== undefined && audience !== 'host' && audience !== 'recipient') throw new BadRequestException();
    const scope = { slug, ...managementMembership(user.id) };
    if (!await prisma.celebration.findFirst({ where: scope, select: { id: true } })) throw new NotFoundException();
    return listPresentationMessages(scope, audience === 'recipient' ? 'public' : 'owner', cursor);
  }

  @Post(':slug/display-mode')
  async changeDisplayMode(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { displayMode?: unknown }) {
    const user = await requireUser(request);
    const displayMode = readDisplayMode(body?.displayMode);
    return prisma.$transaction(async (tx) => {
      const celebration = await tx.celebration.findFirst({
        where: managedCelebrationScope(slug, user.id),
        select: { id: true },
      });
      if (!celebration) throw new NotFoundException();
      return tx.celebrationDesign.upsert({
        where: { celebrationId: celebration.id },
        create: { celebrationId: celebration.id, displayMode, design: {} },
        update: { displayMode },
        select: { displayMode: true },
      });
    });
  }

  @Post(':slug/appearance')
  async saveAppearance(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { appearance?: unknown }) {
    const user = await requireUser(request);
    const appearance = readAppearance(body?.appearance);
    return prisma.$transaction(async (tx) => {
      const celebration = await tx.celebration.findFirst({
        where: managedCelebrationScope(slug, user.id),
        select: { id: true, design: { select: { design: true } } },
      });
      if (!celebration) throw new NotFoundException();
      const previous = celebration.design?.design;
      const document = previous && typeof previous === 'object' && !Array.isArray(previous) ? previous : {};
      await tx.celebrationDesign.upsert({
        where: { celebrationId: celebration.id },
        create: { celebrationId: celebration.id, design: { appearance } },
        update: { design: { ...document, appearance } },
      });
      return { ok: true };
    });
  }

  @Get(':slug/templates')
  @Header('Cache-Control', 'private, no-store')
  async listTemplates(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    const record = await prisma.celebration.findFirst({
      where: { ...ownedCelebrationScope(slug, user.id), status: { not: 'CLOSED' } },
      select: { design: { select: { displayMode: true } } },
    });
    if (!record) throw new NotFoundException();
    const [entitlement, items] = await Promise.all([
      this.premiumEntitlement(prisma, slug, user.id),
      prisma.cardTemplate.findMany({
        where: { status: 'PUBLISHED', access: 'PREMIUM', kind: record.design?.displayMode ?? 'CARD',
          NOT: { slug: { startsWith: 'personal-template-' } },
          OR: [{ occasionCategoryId: null }, { occasionCategory: { isActive: true } }] },
        select: { slug: true, name: true }, orderBy: [{ sortOrder: 'asc' }, { slug: 'asc' }], take: 48,
      }),
    ]);
    return { premium: !!entitlement, items };
  }

  private premiumEntitlement(db: Pick<typeof prisma, 'planPurchase'>, slug: string, userId: string) {
    const now = new Date();
    return db.planPurchase.findFirst({ where: { userId, idempotencyKey: purchaseKey(slug),
      status: 'ACTIVE', plan: { slug: 'premium' }, AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      ] }, select: { id: true } });
  }

  @Post(':slug/template')
  async applyTemplate(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { template?: unknown }) {
    const user = await requireUser(request);
    const templateSlug = body?.template;
    if (typeof templateSlug !== 'string' || !templateSlug || templateSlug.length > 80) throw new BadRequestException();
    return prisma.$transaction(async tx => {
      const card = await tx.celebration.findFirst({ where: { ...ownedCelebrationScope(slug, user.id), status: { not: 'CLOSED' } },
        select: { id: true, design: { select: { design: true, displayMode: true } } } });
      if (!card) throw new NotFoundException();
      const template = await tx.cardTemplate.findFirst({ where: { slug: templateSlug, status: 'PUBLISHED',
        NOT: { slug: { startsWith: 'personal-template-' } }, kind: card.design?.displayMode ?? 'CARD',
        OR: [{ occasionCategoryId: null }, { occasionCategory: { isActive: true } }] } });
      if (!template) throw new NotFoundException();
      if (template.access === 'PREMIUM') {
        const purchase = await this.premiumEntitlement(tx, slug, user.id);
        if (!purchase) throw new ForbiddenException();
      }
      const data = template.design;
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new BadRequestException();
      const cardTheme = readCardTheme(data.cardTheme);
      if (!cardTheme) throw new BadRequestException();
      const previous = card.design?.design;
      const document = previous && typeof previous === 'object' && !Array.isArray(previous) ? previous : {};
      const appearance = document.appearance ? { ...readAppearance(document.appearance), background: cardTheme, upload: null } : undefined;
      const design = { ...document, templateSlug, ...(appearance && { appearance }) };
      await tx.celebration.update({ where: { id: card.id }, data: { cardTheme } });
      await tx.celebrationDesign.upsert({ where: { celebrationId: card.id }, create: { celebrationId: card.id, design }, update: { design } });
      if (document.templateSlug !== templateSlug) {
        await tx.cardTemplate.update({ where: { id: template.id }, data: { usageCount: { increment: 1 } } });
      }
      return { ok: true };
    }, { isolationLevel: 'Serializable' });
  }

  @Post(':slug/publish')
  async publish(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { visibility?: unknown }) {
    const user = await requireUser(request);
    const visibility = body?.visibility;
    if (visibility !== 'PUBLIC' && visibility !== 'UNLISTED' && visibility !== 'PRIVATE') {
      throw new BadRequestException();
    }
    const { count } = await prisma.celebration.updateMany({
      where: { slug, status: 'DRAFT', members: { some: { userId: user.id, role: 'OWNER' } } },
      data: { status: 'ACTIVE', visibility },
    });
    if (!count) throw new NotFoundException();
    return { ok: true };
  }

  @Post(':slug/edit')
  async edit(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string,
    @Body() body: { title?: unknown; description?: unknown; occasion?: unknown; cardTheme?: unknown }) {
    const user = await requireUser(request);
    const title = readText(body?.title, 'عنوان جشن', 120);
    const description = readText(body?.description, 'توضیحات', 2000);
    const occasion = Object.values(Occasion).find((value) => value === body?.occasion);
    if (!title || !occasion) throw new BadRequestException();
    const { count } = await prisma.celebration.updateMany({
      where: { slug, status: 'DRAFT', members: { some: { userId: user.id, role: 'OWNER' } } },
      data: { title, description: description || null, occasion, cardTheme: readCardTheme(body.cardTheme) },
    });
    if (!count) throw new NotFoundException();
    return { ok: true };
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Req() request: Parameters<typeof requireUser>[0], @Query('q') q = '',
    @Query('status') status = '', @Query('page') page?: string) {
    const user = await requireUser(request);
    if (typeof q !== 'string' || q.length > 120 || (page !== undefined && !/^[1-9]\d{0,4}$/.test(page))) throw new BadRequestException();
    const scope: Prisma.CelebrationWhereInput = { AND: [managementMembership(user.id)] };
    if (status === 'SENT' || status === 'SCHEDULED') scope.scheduledDelivery = { status };
    else if (status === 'DRAFT' || status === 'ACTIVE' || status === 'PAUSED' || status === 'CLOSED') scope.status = status;
    else if (status) throw new BadRequestException();
    if (q.trim()) scope.OR = [
      { title: { contains: q.trim(), mode: 'insensitive' } },
      { beneficiary: { displayName: { contains: q.trim(), mode: 'insensitive' } } },
    ];
    const celebrations = await prisma.celebration.findMany({
      where: scope,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: page ? 21 : 50, skip: page ? (Number(page) - 1) * 20 : 0,
      select: { ...fields, id: true, currency: true, settings: { select: { financialEnabled: true } },
        members: { where: { userId: user.id }, select: { role: true } },
        scheduledDelivery: { select: { status: true } },
        _count: { select: { contributions: { where: { status: 'CONFIRMED' } } } },
        ...displayModeField, contributions: {
        where: { type: 'MESSAGE_ONLY', status: 'CONFIRMED', message: { moderationStatus: 'VISIBLE', removedByHostAt: null } },
        take: 20, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true, anonymous: true, guestName: true, message: { select: { body: true } } },
      } },
    });
    const rows = page ? celebrations.slice(0, 20) : celebrations;
    const financialIds = rows.filter(row => row.settings?.financialEnabled).map(row => row.id);
    const byId = financialIds.length ? await prisma.$transaction(async tx => {
      const totals = await tx.contribution.groupBy({ by: ['celebrationId', 'status'], where: {
        celebrationId: { in: financialIds },
        type: 'FINANCIAL', status: { in: [...collectedGiftStatuses] },
      }, _sum: { amount: true } });
      const amounts = await Promise.all(totals.map(async ({ celebrationId, status, _sum }) => {
        const returned = status === 'PARTIALLY_REFUNDED'
          ? await refundedGiftAmount(tx, { celebrationId, type: 'FINANCIAL', status })
          : 0n;
        return { celebrationId, amount: (_sum.amount ?? 0n) - returned };
      }));
      const totalsById = new Map<string, bigint>();
      for (const { celebrationId, amount } of amounts) totalsById.set(celebrationId, (totalsById.get(celebrationId) ?? 0n) + amount);
      return totalsById;
    }, { isolationLevel: 'RepeatableRead' }) : new Map<string, bigint>();
    const items = rows.map(({ id, settings, _count, members, ...row }) => ({
      ...withDisplayMode(row), contributionCount: _count.contributions,
      managementRole: members[0]?.role,
      collected: settings?.financialEnabled ? String(byId.get(id) ?? 0n) : null,
    }));
    return page ? { items, hasMore: celebrations.length > 20 } : items;
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(
    @Req() request: Parameters<typeof requireUser>[0],
    @Body() body: {
      title?: unknown; description?: unknown; beneficiaryName?: unknown; occasion?: unknown;
      cardTheme?: unknown; visibility?: unknown; requestId?: unknown; accountId?: unknown; displayMode?: unknown; coverFont?: unknown;
      options?: unknown; checkout?: unknown; quotedAmount?: unknown; quotedCurrency?: unknown; templateSlug?: unknown;
    },
  ) {
    const user = await requireUser(request);
    if (body?.accountId !== undefined && body.accountId !== user.id) throw new ForbiddenException();
    const title = readText(body?.title, 'عنوان جشن', 120);
    const description = readText(body?.description, 'توضیحات', 2000);
    const beneficiaryName = readText(body?.beneficiaryName, 'نام دریافت‌کننده', 100);
    const occasion = Object.values(Occasion).find((value) => value === body?.occasion);
    if (!title || !occasion) throw new BadRequestException('عنوان و مناسبت جشن را وارد کنید.');
    const cardTheme = readCardTheme(body.cardTheme);
    const coverFont = body.coverFont ?? 'sans';
    if (typeof coverFont !== 'string' || !Object.hasOwn(cardFonts, coverFont)) throw new BadRequestException();
    const design = coverFont === 'sans' ? {} : { appearance: readAppearance({
      background: '', fit: 'cover', upload: null, icon: '', title: '', recipient: '', sender: '',
      font: coverFont, color: '#173c32', size: 30, position: 'center',
    }) };
    const options = body.options === undefined ? defaultOptions : body.options;
    if (!validOptions(options)) throw new BadRequestException('تنظیمات ساخت جشن معتبر نیست.');
    const checkout = body.checkout;
    if (checkout !== undefined && checkout !== 'NOW' && checkout !== 'LATER') throw new BadRequestException();
    if (!checkout && options.plan === 'PREMIUM') throw new BadRequestException('روش پرداخت را انتخاب کنید.');
    const displayMode = body.displayMode === undefined ? 'CARD' : readDisplayMode(body.displayMode);
    const templateSlug = body.templateSlug;
    if (templateSlug !== undefined && (typeof templateSlug !== 'string' || templateSlug.length > 80
      || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(templateSlug))) throw new BadRequestException();
    const visibility = body.visibility ?? 'PRIVATE';
    if (visibility !== 'PRIVATE' && visibility !== 'UNLISTED' && visibility !== 'PUBLIC') {
      throw new BadRequestException('سطح دسترسی معتبر نیست.');
    }
    const requestId = body.requestId;
    if (requestId !== undefined && (typeof requestId !== 'string' ||
      !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(requestId))) {
      throw new BadRequestException('شناسهٔ درخواست معتبر نیست.');
    }
    const slug = requestId?.toLowerCase() ?? randomUUID();

    const finalisation: { plan: typeof options.plan; checkout: Checkout; amount: unknown; currency: unknown } | undefined = checkout ? {
      plan: options.plan, checkout, amount: body.quotedAmount, currency: body.quotedCurrency,
    } : undefined;
    const data: Prisma.CelebrationCreateInput = {
          slug,
          title,
          description: description || null,
          occasion,
          cardTheme,
          currency: options.currency,
          goalType: options.goalAmount ? 'FIXED_GOAL' : 'NO_GOAL',
          goalAmount: options.goalAmount ? BigInt(options.goalAmount) : null,
          visibility,
          status: 'DRAFT',
          members: { create: { userId: user.id, role: 'OWNER' } },
          beneficiary: beneficiaryName ? { create: { displayName: beneficiaryName } } : undefined,
          settings: { create: optionSettings(options) },
      ...(displayMode === 'BOARD' || coverFont !== 'sans' ? { design: { create: { displayMode, design } } } : {}),
    };
    try {
      if (!finalisation && !templateSlug) return await prisma.celebration.create({ data, select: fields });
      return await prisma.$transaction(async (tx) => {
        const draftDesign = { ...design, ...(templateSlug && { templateSlug }) };
        const draft = await tx.celebration.create({
          data: { ...data, design: { create: { displayMode, design: draftDesign } } },
          select: fields,
        });
        if (templateSlug) {
          const template = await tx.cardTemplate.updateMany({
            where: { slug: templateSlug, status: 'PUBLISHED', access: 'FREE', kind: displayMode,
              NOT: { slug: { startsWith: 'personal-template-' } },
              design: { path: ['cardTheme'], equals: cardTheme ?? 'TAZHIB' },
              OR: [{ occasionCategoryId: null }, { occasionCategory: { isActive: true } }] },
            data: { usageCount: { increment: 1 } },
          });
          if (!template.count) throw new BadRequestException('قالب انتخاب‌شده دیگر در دسترس نیست.');
        }
        if (!finalisation) return draft;
        const quote = await verifyCreationCheckout(tx, options.plan, finalisation);
        await tx.celebrationDesign.updateMany({ where: { celebration: { slug } }, data: { design: {
          ...draftDesign,
          finalisation: { plan: options.plan, checkout: finalisation.checkout, amount: quote.amount, currency: quote.currency },
        } } });
        if (quote.id) {
          const active = finalisation.checkout === 'NOW' || quote.amount === '0';
          await tx.planPurchase.create({ data: {
            userId: user.id, planId: quote.id, idempotencyKey: purchaseKey(slug),
            amount: BigInt(quote.amount), currency: quote.currency,
            status: active ? 'ACTIVE' : 'PENDING', startsAt: active ? new Date() : null,
          } });
        }
        return draft;
      });
    } catch (error) {
      if (!requestId || !(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      const saved = await prisma.celebration.findFirst({
        where: { slug, members: { some: { userId: user.id, role: 'OWNER' } } },
        select: { ...fields, currency: true, goalAmount: true, settings: true,
          design: { select: { displayMode: true, design: true } } },
      });
      if (!saved) throw new BadRequestException('شناسهٔ درخواست معتبر نیست.');
      const document = saved.design?.design;
      const snapshot = document && typeof document === 'object' && !Array.isArray(document) ? document.finalisation : null;
      const savedTemplate = document && typeof document === 'object' && !Array.isArray(document) ? document.templateSlug : undefined;
      const savedAppearance = document && typeof document === 'object' && !Array.isArray(document) ? document.appearance : null;
      const savedFont = savedAppearance && typeof savedAppearance === 'object' && !Array.isArray(savedAppearance) ? savedAppearance.font : null;
      const matchesCheckout = !finalisation || (!!snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot) &&
        snapshot.plan === finalisation.plan && snapshot.checkout === finalisation.checkout &&
        snapshot.amount === finalisation.amount && snapshot.currency === finalisation.currency);
      if (saved.status !== 'DRAFT' || saved.title !== title || saved.description !== (description || null) ||
        saved.occasion !== occasion || saved.cardTheme !== (cardTheme ?? 'TAZHIB') ||
        (saved.currency ?? 'IRR') !== options.currency || (saved.goalAmount?.toString() ?? '') !== options.goalAmount ||
        !matchesCheckout || savedTemplate !== templateSlug || (savedFont ?? 'sans') !== coverFont || optionFlags.some(key => (saved.settings?.[key] ?? defaultOptions[key]) !== options[key]) ||
        (saved.design?.displayMode ?? 'CARD') !== displayMode ||
        saved.visibility !== visibility || (saved.beneficiary?.displayName ?? '') !== beneficiaryName) {
        throw new ConflictException('نسخهٔ دیگری از این کارت قبلاً ذخیره شده است.');
      }
      const { design: _design, settings: _settings, goalAmount: _goal, currency: _currency, ...draft } = saved;
      return draft;
    }
  }
}
