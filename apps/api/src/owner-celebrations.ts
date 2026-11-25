import { BadRequestException, Body, Controller, Get, Header, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { Occasion } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { requireUser } from './auth';
import { prisma } from './db';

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
  if (value === 'TAZHIB' || value === 'HAFT_RANG' || value === 'GOL_MORGH') return value;
  throw new BadRequestException('طرح کارت معتبر نیست.');
}

@Controller('owner/celebrations')
export class OwnerCelebrationsController {
  @Get(':slug')
  @Header('Cache-Control', 'private, no-store')
  async detail(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string) {
    const user = await requireUser(request);
    const celebration = await prisma.celebration.findFirst({
      where: { slug, members: { some: { userId: user.id, role: 'OWNER' } } },
      select: fields,
    });
    if (!celebration) throw new NotFoundException();
    return celebration;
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
  async list(@Req() request: Parameters<typeof requireUser>[0]) {
    const user = await requireUser(request);
    return prisma.celebration.findMany({
      where: { members: { some: { userId: user.id, role: 'OWNER' } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 50,
      select: { ...fields, contributions: {
        where: { type: 'MESSAGE_ONLY', status: 'CONFIRMED', message: { moderationStatus: 'VISIBLE' } },
        take: 20, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true, anonymous: true, guestName: true, message: { select: { body: true } } },
      } },
    });
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(
    @Req() request: Parameters<typeof requireUser>[0],
    @Body() body: { title?: unknown; description?: unknown; beneficiaryName?: unknown; occasion?: unknown; cardTheme?: unknown },
  ) {
    const user = await requireUser(request);
    const title = readText(body?.title, 'عنوان جشن', 120);
    const description = readText(body?.description, 'توضیحات', 2000);
    const beneficiaryName = readText(body?.beneficiaryName, 'نام دریافت‌کننده', 100);
    const occasion = Object.values(Occasion).find((value) => value === body?.occasion);
    if (!title || !occasion) throw new BadRequestException('عنوان و مناسبت جشن را وارد کنید.');

    return prisma.celebration.create({
      data: {
        slug: randomUUID(),
        title,
        description: description || null,
        occasion,
        cardTheme: readCardTheme(body.cardTheme),
        currency: 'IRR',
        visibility: 'PRIVATE',
        status: 'DRAFT',
        members: { create: { userId: user.id, role: 'OWNER' } },
        beneficiary: beneficiaryName ? { create: { displayName: beneficiaryName } } : undefined,
        settings: { create: { financialEnabled: false } },
      },
      select: fields,
    });
  }
}
