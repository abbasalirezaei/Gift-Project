import {
  BadRequestException, Body, ConflictException, Controller, Get, Header, Headers, NotFoundException,
  Param, ParseUUIDPipe, Post, Query, Req,
} from '@nestjs/common';
import { Occasion, Prisma, TemplateAccess, TemplateKind, TemplateStatus } from '@prisma/client';
import { checkWriteHeader, requireAdmin } from './admin';
import { prisma } from './db';
import { randomUUID } from 'node:crypto';
import { requireUser } from './auth';
import { readAppearance } from './appearance';
import { RequiresSession } from './features/auth/session.guard';

const privatePrefix = 'personal-template-';
const editorialScope = { NOT: { slug: { startsWith: privatePrefix } } };

const publicFields = {
  slug: true, name: true, description: true, occasion: true, kind: true, access: true,
  design: true, sortOrder: true, publishedAt: true, usageCount: true,
  occasionCategory: { select: { slug: true, isActive: true } },
  previewAsset: { select: { id: true, contentType: true, sizeBytes: true } },
} satisfies Prisma.CardTemplateSelect;
const adminFields = { ...publicFields, id: true, status: true, updatedAt: true } satisfies Prisma.CardTemplateSelect;
const publicScope = {
  ...editorialScope,
  status: 'PUBLISHED',
  OR: [{ occasionCategoryId: null }, { occasionCategory: { isActive: true } }],
} satisfies Prisma.CardTemplateWhereInput;
type SessionRequest = Parameters<typeof requireAdmin>[0];
type TemplateInput = Record<string, unknown>;
const themes = ['TAZHIB', 'HAFT_RANG', 'GOL_MORGH', 'HELLO_BABY'];

async function templateInput(body: TemplateInput | undefined) {
  const { slug, name, description, category, occasion, kind, access, cardTheme, sortOrder } = body ?? {};
  const validOccasion = Object.values(Occasion).find((value) => value === occasion);
  const validKind = Object.values(TemplateKind).find((value) => value === kind);
  const validAccess = Object.values(TemplateAccess).find((value) => value === access);
  if (typeof slug !== 'string' || slug.startsWith(privatePrefix) || slug.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    typeof name !== 'string' || !name.trim() || name.trim().length > 120 ||
    (description != null && (typeof description !== 'string' || description.length > 500)) ||
    (category != null && (typeof category !== 'string' || category.length > 80)) ||
    !validOccasion || !validKind || !validAccess || typeof cardTheme !== 'string' || !themes.includes(cardTheme) ||
    typeof sortOrder !== 'number' || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) {
    throw new BadRequestException('Invalid template');
  }
  const categoryRow = category ? await prisma.occasionCategory.findUnique({
    where: { locale_slug: { locale: 'fa-IR', slug: category } },
    select: { id: true, occasion: true, isActive: true },
  }) : null;
  if (category && (!categoryRow?.isActive || categoryRow.occasion !== validOccasion)) {
    throw new BadRequestException('Invalid occasion category');
  }
  return {
    slug, name: name.trim(), description: description?.trim() || null, occasion: validOccasion,
    kind: validKind, access: validAccess, sortOrder, design: { cardTheme }, occasionCategoryId: categoryRow?.id ?? null,
  };
}

@Controller('templates')
export class TemplatesController {
  @Get()
  async list(
    @Query('kind') kind?: string,
    @Query('occasion') occasion?: string,
    @Query('access') access?: string,
    @Query('q') search?: string,
  ) {
    if (kind && !Object.values(TemplateKind).includes(kind as TemplateKind)) throw new BadRequestException('Invalid template kind');
    if (access && !Object.values(TemplateAccess).includes(access as TemplateAccess)) throw new BadRequestException('Invalid template access');
    if ((search !== undefined && (typeof search !== 'string' || search.length > 100)) ||
      (occasion !== undefined && (typeof occasion !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(occasion)))) {
      throw new BadRequestException('Invalid template query');
    }
    const q = search?.trim();
    return prisma.cardTemplate.findMany({
      where: {
        ...publicScope,
        ...(kind ? { kind: kind as TemplateKind } : {}),
        ...(access ? { access: access as TemplateAccess } : {}),
        ...(occasion ? { occasionCategory: { locale: 'fa-IR', slug: occasion, isActive: true } } : {}),
        ...(q ? { AND: { OR: [{ name: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }] } } : {}),
      },
      select: publicFields,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
      take: 48,
    });
  }

  @Get(':slug')
  async detail(@Param('slug') slug: string) {
    const template = await prisma.cardTemplate.findFirst({ where: { slug, ...publicScope }, select: publicFields });
    if (!template) throw new NotFoundException();
    return template;
  }
}

@Controller('owner/templates')
@RequiresSession()
export class PersonalTemplatesController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: SessionRequest) {
    const { id: ownerId } = await requireUser(request);
    return prisma.cardTemplate.findMany({
      where: { ownerId, slug: { startsWith: privatePrefix }, status: 'DRAFT' },
      select: { id: true, name: true }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  async detail(@Req() request: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    const { id: ownerId } = await requireUser(request);
    const row = await prisma.cardTemplate.findFirst({
      where: { id, ownerId, slug: { startsWith: privatePrefix }, status: 'DRAFT' }, select: { design: true },
    });
    if (!row) throw new NotFoundException();
    return row.design;
  }

  @Post()
  async create(@Req() request: SessionRequest, @Body() body: TemplateInput) {
    const { id: ownerId } = await requireUser(request);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 120 || (body.kind !== 'CARD' && body.kind !== 'BOARD')) throw new BadRequestException();
    const design = readAppearance(body.appearance);
    return prisma.cardTemplate.create({ data: {
      name, ownerId, kind: body.kind, slug: privatePrefix + randomUUID(), occasion: 'OTHER', status: 'DRAFT', design,
    }, select: { id: true, name: true } });
  }
}

@Controller('admin/templates')
@RequiresSession()
export class AdminTemplatesController {
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: SessionRequest, @Query('page') page = '1',
    @Query('q') search?: string, @Query('category') category?: string) {
    await requireAdmin(request);
    if (!/^[1-9]\d{0,5}$/.test(page)) throw new BadRequestException();
    const q = typeof search === 'string' ? search.trim().slice(0, 120) : '';
    if (category !== undefined && (typeof category !== 'string' || !/^[a-z0-9-]{1,80}$/.test(category))) throw new BadRequestException();
    const rows = await prisma.cardTemplate.findMany({
      where: { ...editorialScope, ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
        ...(category ? { occasionCategory: { slug: category } } : {}) },
      skip: (Number(page) - 1) * 30, take: 31, orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], select: adminFields,
    });
    return { items: rows.slice(0, 30), hasMore: rows.length > 30 };
  }

  @Post()
  async create(@Req() request: SessionRequest, @Headers('x-gift-admin-action') marker: string, @Body() body: TemplateInput) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const data = await templateInput(body);
    return this.write(actor.id, 'TEMPLATE_CREATED', (tx) => tx.cardTemplate.create({
      data: { ...data, ownerId: actor.id }, select: adminFields,
    }));
  }

  @Post(':id/edit')
  async edit(@Req() request: SessionRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string, @Body() body: TemplateInput) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const data = await templateInput(body);
    return this.write(actor.id, 'TEMPLATE_EDITED', (tx) => tx.cardTemplate.update({
      where: { id, ...editorialScope, updatedAt: this.version(body?.version) }, data, select: adminFields,
    }));
  }

  @Post(':id/status')
  async status(@Req() request: SessionRequest, @Headers('x-gift-admin-action') marker: string,
    @Param('id', ParseUUIDPipe) id: string, @Body() body: TemplateInput) {
    const actor = await requireAdmin(request);
    checkWriteHeader(marker);
    const status = Object.values(TemplateStatus).find((value) => value === body?.status);
    if (!status) throw new BadRequestException();
    return this.write(actor.id, 'TEMPLATE_STATUS_CHANGED', async (tx) => {
      const where = { id, ...editorialScope, updatedAt: this.version(body?.version), status: { not: status } };
      const current = status === 'PUBLISHED' ? await tx.cardTemplate.findFirst({ where, select: { publishedAt: true } }) : null;
      return tx.cardTemplate.update({
        where, data: { status, ...(status === 'PUBLISHED' && { publishedAt: current?.publishedAt ?? new Date() }) },
        select: adminFields,
      });
    });
  }

  private version(input: unknown) {
    if (typeof input !== 'string') throw new BadRequestException();
    const date = new Date(input);
    if (!Number.isFinite(date.getTime()) || date.toISOString() !== input) throw new BadRequestException();
    return date;
  }

  private async write(actorId: string, action: string,
    operation: (tx: Prisma.TransactionClient) => Promise<Prisma.CardTemplateGetPayload<{ select: typeof adminFields }>>) {
    try {
      return await prisma.$transaction(async (tx) => {
        const template = await operation(tx);
        await tx.adminAuditLog.create({ data: {
          actorId, action, targetType: 'CardTemplate', targetId: template.id,
          metadata: { slug: template.slug, status: template.status },
        } });
        return template;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') throw new ConflictException('Template slug already exists');
        if (error.code === 'P2025') throw new ConflictException('Template changed or no longer exists');
      }
      throw error;
    }
  }
}
