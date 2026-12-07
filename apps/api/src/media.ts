import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Header, NotFoundException, Param, Post, Query, Redirect, Req, ServiceUnavailableException, StreamableFile } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { cookieToken, requireUser } from './auth';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';
import { downloadObjectUrl, readUpload, storeObject, uploadObjectUrl } from './object-storage';
import { lockOwnedMedia } from './media-ownership';
import { managedCelebrationScope, managementMembership, publicCelebrationScope, publicMessageScope } from './celebration-presentation';

const provider = 'S3';
const maxBytes = 5 * 1024 * 1024;
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const types = ['image/jpeg', 'image/png', 'image/webp'] as const;
const absent = () => new NotFoundException('رسانه در دسترس نیست.');
const storageUnavailable = () => new ServiceUnavailableException('ذخیره‌سازی رسانه موقتاً در دسترس نیست.');

function celebrationMediaScope(slug: string) {
  const celebration = publicCelebrationScope(slug);
  return { OR: [
    { celebrationCovers: { some: celebration } },
    { messages: { some: { ...publicMessageScope, contribution: { status: 'CONFIRMED' as const, celebration } } } },
  ] };
}

@Controller('celebrations/:slug/media')
export class CelebrationMediaController {
  @Get()
  async list(@Param('slug') slug: string, @Query('cursor') cursor?: string) {
    if (!await prisma.celebration.findFirst({ where: publicCelebrationScope(slug), select: { id: true } })) throw absent();
    const where = { ...celebrationMediaScope(slug), storageProvider: provider, deletedAt: null, status: 'READY' as const };
    if (cursor && (!uuid.test(cursor) || !await prisma.mediaAsset.findFirst({ where: { ...where, id: cursor }, select: { id: true } }))) {
      throw new BadRequestException('صفحهٔ رسانه‌ها معتبر نیست.');
    }
    const rows = await prisma.mediaAsset.findMany({
      where, take: 25, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: { id: true },
    });
    const items = rows.slice(0, 24);
    return { items, nextCursor: rows.length > 24 ? items.at(-1)?.id : null };
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  async view(@Param('slug') slug: string, @Param('id') id: string, @Req() request: Parameters<typeof requireUser>[0]) {
    if (!uuid.test(id)) throw absent();
    const base = { id, storageProvider: provider, deletedAt: null, status: 'READY' as const };
    const select = { storageKey: true, contentType: true, sizeBytes: true } as const;
    let asset = await prisma.mediaAsset.findFirst({ where: { ...base, ...celebrationMediaScope(slug) }, select });
    if (!asset && cookieToken(request)) {
      const { id: userId } = await requireUser(request);
      const celebration = { slug, ...managementMembership(userId) };
      asset = await prisma.mediaAsset.findFirst({ where: { ...base, OR: [
        { celebrationCovers: { some: celebration } },
        { messages: { some: { moderationStatus: 'VISIBLE', removedByHostAt: null, contribution: { status: 'CONFIRMED', celebration } } } },
      ] }, select });
    }
    if (!asset?.contentType || !asset.sizeBytes || asset.sizeBytes > BigInt(maxBytes)) throw absent();
    const bytes = await readUpload(asset.storageKey, Number(asset.sizeBytes)).catch(() => { throw storageUnavailable(); });
    if (!bytes) throw absent();
    return new StreamableFile(bytes, { type: asset.contentType, length: bytes.length });
  }
}

export function readUploadInput(input: { requestId?: unknown; contentType?: unknown; sizeBytes?: unknown; checksumSha256?: unknown; originalName?: unknown } | undefined) {
  const { requestId, contentType, sizeBytes, checksumSha256, originalName } = input ?? {};
  const type = types.find(value => value === contentType);
  if (typeof requestId !== 'string' || !uuid.test(requestId) || !type ||
      typeof sizeBytes !== 'number' || !Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > maxBytes ||
      typeof checksumSha256 !== 'string' || !/^[\da-f]{64}$/i.test(checksumSha256) ||
      (originalName !== undefined && (typeof originalName !== 'string' || originalName.length > 200))) {
    throw new BadRequestException('فقط تصویر JPEG، PNG یا WebP تا ۵ مگابایت با مشخصات معتبر قابل بارگذاری است.');
  }
  return { id: requestId.toLowerCase(), contentType: type, sizeBytes: BigInt(sizeBytes),
    checksumSha256: checksumSha256.toLowerCase(), originalName: typeof originalName === 'string' ? originalName : null };
}

export function hasImageSignature(bytes: Buffer, contentType: string) {
  if (contentType === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  if (contentType === 'image/jpeg') return bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
  return contentType === 'image/webp' && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
}

@Controller('media')
@RequiresSession()
export class MediaController {
  @Post('avatar')
  async setAvatar(@Req() request: Parameters<typeof requireUser>[0], @Body() input: { mediaId?: unknown }) {
    const user = await requireUser(request);
    await prisma.$transaction(async tx => {
      const avatarId = input?.mediaId === null ? null : await lockOwnedMedia(tx, input?.mediaId, user.id);
      const result = await tx.user.updateMany({ where: { id: user.id, deletedAt: null }, data: { avatarId } });
      if (!result.count) throw absent();
    });
    return { ok: true };
  }

  @Post('celebrations/:slug/cover')
  async setCover(@Req() request: Parameters<typeof requireUser>[0], @Param('slug') slug: string, @Body() input: { mediaId?: unknown }) {
    const user = await requireUser(request);
    await prisma.$transaction(async tx => {
      const coverId = input?.mediaId === null ? null : await lockOwnedMedia(tx, input?.mediaId, user.id);
      const result = await tx.celebration.updateMany({ where: managedCelebrationScope(slug, user.id), data: { coverId } });
      if (!result.count) throw absent();
    });
    return { ok: true };
  }

  @Get()
  async list(@Req() request: Parameters<typeof requireUser>[0], @Query('cursor') cursor?: string) {
    const user = await requireUser(request);
    const where = { ownerId: user.id, storageProvider: provider, status: 'READY' as const, deletedAt: null };
    if (cursor && (!uuid.test(cursor) || !await prisma.mediaAsset.findFirst({ where: { ...where, id: cursor }, select: { id: true } }))) {
      throw new BadRequestException('صفحهٔ رسانه‌ها معتبر نیست.');
    }
    const rows = await prisma.mediaAsset.findMany({
      where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 25,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: { id: true, originalName: true, contentType: true, sizeBytes: true, createdAt: true },
    });
    const items = rows.slice(0, 24).map(item => ({ ...item, sizeBytes: item.sizeBytes?.toString() ?? null }));
    return { items, nextCursor: rows.length > 24 ? items.at(-1)?.id : null };
  }

  @Post('upload-request')
  async requestUpload(@Req() request: Parameters<typeof requireUser>[0], @Body() input: Parameters<typeof readUploadInput>[0]) {
    const user = await requireUser(request);
    if (!process.env.S3_BUCKET) throw storageUnavailable();
    const data = readUploadInput(input);
    const storageKey = `media/${user.id}/${data.id}`;
    await prisma.mediaAsset.createMany({ data: [{ ...data, ownerId: user.id, storageKey, storageProvider: provider }], skipDuplicates: true });
    const asset = await prisma.mediaAsset.findFirst({ where: { ...data, ownerId: user.id, storageKey, storageProvider: provider, deletedAt: null } });
    if (!asset || asset.status !== 'UPLOADED') throw new ConflictException('این شناسه برای بارگذاری دیگری استفاده شده است.');
    const checksum = Buffer.from(data.checksumSha256, 'hex').toString('base64');
    const uploadUrl = await uploadObjectUrl(`${storageKey}/pending`, data.contentType, Number(data.sizeBytes), checksum).catch(() => { throw storageUnavailable(); });
    return { id: asset.id, uploadUrl, expiresIn: 300, headers: { 'Content-Type': data.contentType, 'x-amz-checksum-sha256': checksum } };
  }

  @Post(':id/complete')
  async complete(@Req() request: Parameters<typeof requireUser>[0], @Param('id') id: string) {
    const asset = await this.owned(request, id);
    if (asset.status === 'READY') return { id: asset.id, status: asset.status };
    if (asset.status !== 'UPLOADED' || !asset.sizeBytes || !asset.contentType || !asset.checksumSha256) throw absent();
    const bytes = await readUpload(`${asset.storageKey}/pending`, Number(asset.sizeBytes)).catch((error: unknown) => {
      if (error instanceof Error && (error.name === 'NoSuchKey' || error.name === 'NotFound')) return null;
      throw storageUnavailable();
    });
    if (!bytes || !hasImageSignature(bytes, asset.contentType) ||
        createHash('sha256').update(bytes).digest('hex') !== asset.checksumSha256) {
      throw new BadRequestException('فایل بارگذاری‌شده با مشخصات ثبت‌شده مطابقت ندارد.');
    }
    await storeObject(asset.storageKey, bytes, asset.contentType).catch(() => { throw storageUnavailable(); });
    const result = await prisma.mediaAsset.updateMany({
      where: { id: asset.id, ownerId: asset.ownerId, status: { in: ['UPLOADED', 'READY'] }, deletedAt: null }, data: { status: 'READY' },
    });
    if (!result.count) throw absent();
    return { id: asset.id, status: 'READY' };
  }

  @Get(':id')
  async get(@Req() request: Parameters<typeof requireUser>[0], @Param('id') id: string) {
    const asset = await this.owned(request, id);
    if (asset.status !== 'READY' || !asset.contentType) throw absent();
    const url = await downloadObjectUrl(asset.storageKey, asset.contentType).catch(() => { throw storageUnavailable(); });
    return { id: asset.id, url, expiresIn: 60, contentType: asset.contentType, originalName: asset.originalName, sizeBytes: asset.sizeBytes?.toString() };
  }

  @Get(':id/image')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  @Header('Referrer-Policy', 'no-referrer')
  @Redirect()
  async image(@Req() request: Parameters<typeof requireUser>[0], @Param('id') id: string) {
    return { url: (await this.get(request, id)).url };
  }

  @Delete(':id')
  async delete(@Req() request: Parameters<typeof requireUser>[0], @Param('id') id: string) {
    const asset = await this.owned(request, id);
    const result = await prisma.$transaction(async tx => {
      const where = { id: asset.id, ownerId: asset.ownerId, deletedAt: null };
      await tx.mediaAsset.updateMany({ where, data: { updatedAt: new Date() } });
      return tx.mediaAsset.updateMany({
        where: { ...where, celebrationCovers: { none: {} }, templatePreviews: { none: {} },
          avatars: { none: {} }, messages: { none: {} }, cardLayers: { none: { OR: [{ active: true }, { published: true }] } } },
        data: { status: 'DELETED', deletedAt: new Date() },
      });
    });
    if (!result.count) throw new ConflictException('رسانه قابل حذف نیست یا هنوز در حال استفاده است.');
    return { ok: true };
  }

  private async owned(request: Parameters<typeof requireUser>[0], id: string) {
    const user = await requireUser(request);
    if (!uuid.test(id)) throw absent();
    const asset = await prisma.mediaAsset.findFirst({ where: { id, ownerId: user.id, storageProvider: provider, deletedAt: null } });
    if (!asset) throw absent();
    return asset;
  }
}
