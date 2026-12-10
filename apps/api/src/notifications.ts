import { BadRequestException, Controller, Get, Header, NotFoundException, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import type { NotificationType, Prisma } from '@prisma/client';
import { requireUser } from './auth';
import { prisma } from './db';
import { RequiresSession } from './features/auth/session.guard';

const pageSize = 25;
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function notificationText(type: NotificationType, payload: Prisma.JsonValue, locale?: string) {
  const data = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  const recipient = typeof data.recipientName === 'string' ? data.recipientName : '';
  const celebration = typeof data.title === 'string' ? data.title : '';
  if (type === 'REMINDER' && data.phase === 'advance') {
    return locale === 'en-US'
      ? { title: 'Upcoming occasion', body: `The occasion for ${recipient} is coming up soon.` }
      : { title: 'مناسبت نزدیک است', body: `مناسبت «${recipient}» نزدیک است. حواست به تاریخش باشد.` };
  }
  if (locale === 'en-US') {
    if (type === 'REMINDER') return { title: 'Occasion reminder', body: recipient ? `Your reminder for ${recipient} is due.` : 'Your occasion reminder is due.' };
    if (type === 'DELIVERY') return { title: 'Celebration delivery', body: `“${celebration}” is ready for its recipient.` };
    if (type === 'MESSAGE') return { title: 'New message', body: `A new message was posted for “${celebration}”.` };
    return { title: 'Ham-Hediye notification', body: 'A new notification is available in your account.' };
  }
  if (type === 'REMINDER') return { title: 'یادآوری مناسبت', body: recipient ? `زمان یادآوری مناسبت برای «${recipient}» رسیده است.` : 'زمان یادآوری مناسبت رسیده است.' };
  if (type === 'DELIVERY') return { title: 'تحویل جشن', body: `جشن «${celebration}» برای دریافت آماده شد.` };
  if (type === 'MESSAGE') return { title: 'پیام تازه', body: `پیام تازه‌ای برای جشن «${celebration}» ثبت شد.` };
  return { title: 'اعلان هم‌هدیه', body: 'اعلان تازه‌ای در حساب شما ثبت شده است.' };
}

@Controller('notifications')
@RequiresSession()
export class NotificationsController {
  @Get('unread')
  @Header('Cache-Control', 'private, no-store')
  async unread(@Req() request: Parameters<typeof requireUser>[0]) {
    const user = await requireUser(request);
    return { unread: await prisma.notification.count({ where: { userId: user.id, readAt: null, visible: true } }) };
  }
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: Parameters<typeof requireUser>[0], @Query('after') after?: string, @Query('locale') locale?: string) {
    const user = await requireUser(request);
    if (after !== undefined && (typeof after !== 'string' || !uuid.test(after))) throw new BadRequestException('صفحهٔ اعلان‌ها معتبر نیست.');
    const scope = { userId: user.id, visible: true };
    const anchor = after ? await prisma.notification.findFirst({ where: { ...scope, id: after }, select: { id: true, createdAt: true } }) : null;
    if (after && !anchor) throw new BadRequestException('صفحهٔ اعلان‌ها معتبر نیست.');
    const [rows, unread] = await Promise.all([
      prisma.notification.findMany({
        where: { ...scope, ...(anchor ? { OR: [
          { createdAt: { lt: anchor.createdAt } }, { createdAt: anchor.createdAt, id: { lt: anchor.id } },
        ] } : {}) },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: pageSize + 1,
        select: { id: true, type: true, payload: true, readAt: true, createdAt: true },
      }),
      prisma.notification.count({ where: { ...scope, readAt: null } }),
    ]);
    return { items: rows.slice(0, pageSize).map(({ payload, ...row }) => ({ ...row, ...notificationText(row.type, payload, locale) })),
      unread, nextCursor: rows.length > pageSize ? rows[pageSize - 1].id : null };
  }

  @Post('read-all')
  @Header('Cache-Control', 'private, no-store')
  async readAll(@Req() request: Parameters<typeof requireUser>[0]) {
    const user = await requireUser(request);
    const { count } = await prisma.notification.updateMany({ where: { userId: user.id, readAt: null, visible: true }, data: { readAt: new Date() } });
    return { count };
  }

  @Post(':id/read')
  @Header('Cache-Control', 'private, no-store')
  async read(@Req() request: Parameters<typeof requireUser>[0], @Param('id', ParseUUIDPipe) id: string) {
    const user = await requireUser(request);
    const where = { id, userId: user.id, visible: true };
    const { count } = await prisma.notification.updateMany({ where: { ...where, readAt: null }, data: { readAt: new Date() } });
    if (!count && !await prisma.notification.findFirst({ where, select: { id: true } })) throw new NotFoundException('اعلان در دسترس نیست.');
    return { ok: true };
  }
}
