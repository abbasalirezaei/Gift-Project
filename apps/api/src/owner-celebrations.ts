import { BadRequestException, Body, Controller, Get, Header, Post, Req } from '@nestjs/common';
import { Occasion } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { requireUser } from './auth';
import { prisma } from './db';

const fields = {
  slug: true,
  title: true,
  description: true,
  occasion: true,
  status: true,
  beneficiary: { select: { displayName: true } },
} as const;

function readText(value: unknown, label: string, limit: number) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > limit) {
    throw new BadRequestException(`${label} باید حداکثر ${limit} کاراکتر باشد.`);
  }
  return value.trim();
}

@Controller('owner/celebrations')
export class OwnerCelebrationsController {
  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Req() request: Parameters<typeof requireUser>[0]) {
    const user = await requireUser(request);
    return prisma.celebration.findMany({
      where: { members: { some: { userId: user.id, role: 'OWNER' } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 50,
      select: fields,
    });
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(
    @Req() request: Parameters<typeof requireUser>[0],
    @Body() body: { title?: unknown; description?: unknown; beneficiaryName?: unknown; occasion?: unknown },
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
