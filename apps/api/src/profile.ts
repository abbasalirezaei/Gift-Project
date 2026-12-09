import { Inject, BadRequestException, Body, Controller, Get, Header, NotFoundException, Param, ParseUUIDPipe, Post, Req, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { codeLifetimeMs, cookieToken, deliverCode, hashCode, normalizeEmail, passwordMatches, requireUser, throttle, validateCode } from './auth';
import { prisma } from './db';
import { ProfileService } from './features/profile/profile.service';
import { UpdateProfileDto } from './features/profile/profile.dto';
import { RequiresSession } from './features/auth/session.guard';

const emailChangePurpose = 'CHANGE_EMAIL';
const invalidEmailChange = () => new BadRequestException('کد تغییر ایمیل نامعتبر یا منقضی شده است.');
const accountVersion = (email: string | null, passwordHash: string) => createHash('sha256')
  .update(JSON.stringify([email, passwordHash])).digest('hex');

@Controller('account')
@RequiresSession()
export class ProfileController {
  constructor(@Inject(ProfileService) private readonly profileService: ProfileService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  async details(@Req() request: Parameters<typeof requireUser>[0]) {
    const user = await this.profileService.requireUser(request);
    const [profile, sessions, payments, purchases] = await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id, deletedAt: null },
        select: { displayName: true, email: true, emailVerifiedAt: true, phone: true, preferredLocale: true, emailNotificationsEnabled: true, avatarId: true },
      }),
      prisma.authSession.count({ where: { userId: user.id, expiresAt: { gt: new Date() } } }),
      prisma.payment.findMany({
        where: { contribution: { userId: user.id } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 20,
        select: { id: true, status: true, amount: true, currency: true, createdAt: true },
      }),
      prisma.planPurchase.findMany({
        where: { userId: user.id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 20,
        select: { id: true, status: true, amount: true, currency: true, createdAt: true },
      }),
    ]);
    if (!profile) throw new UnauthorizedException();
    return {
      profile,
      sessions,
      payments: payments.map((item) => ({ ...item, amount: item.amount.toString() })),
      purchases: purchases.map((item) => ({ ...item, amount: item.amount.toString() })),
    };
  }

  @Get('sessions')
  @Header('Cache-Control', 'private, no-store')
  async listSessions(@Req() request: Parameters<typeof requireUser>[0]) {
    const user = await requireUser(request);
    const token = cookieToken(request);
    if (!token) throw new UnauthorizedException();
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const where = { userId: user.id, expiresAt: { gt: new Date() } };
    const [current, rows] = await Promise.all([
      prisma.authSession.findFirst({ where: { ...where, tokenHash }, select: { id: true, createdAt: true, expiresAt: true } }),
      prisma.authSession.findMany({ where: { ...where, tokenHash: { not: tokenHash } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50, select: { id: true, createdAt: true, expiresAt: true } }),
    ]);
    if (!current) throw new UnauthorizedException();
    return { items: [{ ...current, current: true }, ...rows.map(row => ({ ...row, current: false }))] };
  }

  @Post('sessions/:id/revoke')
  async revokeSession(@Req() request: Parameters<typeof requireUser>[0], @Param('id', ParseUUIDPipe) id: string) {
    const user = await requireUser(request);
    const token = cookieToken(request);
    if (!token) throw new UnauthorizedException();
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const { count } = await prisma.authSession.deleteMany({ where: { id, userId: user.id, tokenHash: { not: tokenHash } } });
    if (!count) throw new NotFoundException('نشست در دسترس نیست.');
    return { ok: true };
  }
  @Post('sessions/revoke-others')
  async revokeOtherSessions(@Req() request: Parameters<typeof requireUser>[0]) {
    const user = await requireUser(request);
    const token = cookieToken(request);
    if (!token) throw new UnauthorizedException();
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await prisma.authSession.deleteMany({ where: { userId: user.id, tokenHash: { not: tokenHash } } });
    return { ok: true };
  }

  @Post('preferences')
  async updatePreferences(@Req() request: Parameters<typeof requireUser>[0], @Body() body: { locale?: unknown; emailNotificationsEnabled?: unknown }) {
    const user = await requireUser(request);
    const locale = body?.locale;
    const enabled = body?.emailNotificationsEnabled;
    if ((locale !== 'fa-IR' && locale !== 'en-US') || typeof enabled !== 'boolean') {
      throw new BadRequestException('تنظیمات حساب معتبر نیست.');
    }
    const updated = await prisma.user.updateMany({
      where: { id: user.id, deletedAt: null },
      data: { preferredLocale: locale, emailNotificationsEnabled: enabled },
    });
    if (!updated.count) throw new UnauthorizedException();
    return { ok: true };
  }

  @Get('preferences')
  @Header('Cache-Control', 'private, no-store')
  async readPreferences(@Req() request: Parameters<typeof requireUser>[0]) {
    const user = await requireUser(request);
    const preferences = await prisma.user.findFirst({
      where: { id: user.id, deletedAt: null },
      select: { preferredLocale: true, emailNotificationsEnabled: true },
    });
    if (!preferences) throw new UnauthorizedException();
    return preferences;
  }

  @Post('close')
  async closeAccount(@Req() request: Parameters<typeof requireUser>[0], @Body() body: { password?: unknown }) {
    const user = await requireUser(request);
    if (typeof body?.password !== 'string' || !body.password || body.password.length > 128) {
      throw new BadRequestException('رمز حساب را وارد کنید.');
    }
    await throttle('close-account', user.id, 5);
    const current = await prisma.user.findUnique({
      where: { id: user.id, deletedAt: null },
      select: { passwordHash: true },
    });
    if (!current?.passwordHash || !await passwordMatches(body.password, current.passwordHash)) {
      throw new BadRequestException('رمز حساب درست نیست.');
    }
    const closed = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: { id: user.id, deletedAt: null, passwordHash: current.passwordHash },
        data: { deletedAt: new Date(), passwordHash: null },
      });
      if (!updated.count) return false;
      await tx.authSession.deleteMany({ where: { userId: user.id } });
      return true;
    });
    if (!closed) throw new BadRequestException('حساب تغییر کرده است. دوباره تلاش کنید.');
    return { ok: true };
  }

  @Post('email/request')
  async requestEmailChange(@Req() request: Parameters<typeof requireUser>[0], @Body() body: { email?: unknown; password?: unknown }) {
    const user = await requireUser(request);
    const email = normalizeEmail(body?.email);
    if (email === user.email) throw new BadRequestException('ایمیل جدید باید با ایمیل حساب متفاوت باشد.');
    if (typeof body?.password !== 'string' || !body.password || body.password.length > 128) {
      throw new BadRequestException('رمز حساب را وارد کنید.');
    }
    await throttle('change-email', user.id, 5);
    await throttle('change-email-target', email, 5);
    const current = await prisma.user.findUnique({
      where: { id: user.id, deletedAt: null },
      select: { email: true, passwordHash: true },
    });
    if (!current?.passwordHash || !await passwordMatches(body.password, current.passwordHash)) {
      throw new BadRequestException('رمز حساب درست نیست.');
    }
    const id = randomUUID();
    const code = randomInt(100000, 1000000).toString();
    await prisma.emailAuthChallenge.deleteMany({
      where: { email, purpose: emailChangePurpose, expiresAt: { lte: new Date() } },
    });
    await prisma.emailAuthChallenge.create({ data: {
      id, email, purpose: emailChangePurpose, pendingName: user.id,
      pendingHash: accountVersion(current.email, current.passwordHash), codeHash: hashCode(id, code),
      expiresAt: new Date(Date.now() + codeLifetimeMs),
    } });
    try {
      await deliverCode(email, code, 'email-change');
    } catch {
      await prisma.emailAuthChallenge.deleteMany({ where: { id } });
      throw new ServiceUnavailableException('ارسال کد تأیید انجام نشد.');
    }
    return { id };
  }

  @Post('email/verify')
  async verifyEmailChange(@Req() request: Parameters<typeof requireUser>[0], @Body() body: { id?: unknown; code?: unknown }) {
    const user = await requireUser(request);
    const code = validateCode(body?.code);
    const id = body?.id;
    if (typeof id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw invalidEmailChange();
    await throttle('change-email-verify', user.id, 30);
    const where = {
      id, purpose: emailChangePurpose, pendingName: user.id,
      consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 },
    };
    const digest = hashCode(id, code);
    const candidate = await prisma.emailAuthChallenge.findFirst({ where: { ...where, codeHash: digest } });
    if (!candidate) {
      await prisma.emailAuthChallenge.updateMany({ where: { ...where, codeHash: { not: digest } }, data: { attempts: { increment: 1 } } });
      throw invalidEmailChange();
    }
    try {
      const updated = await prisma.$transaction(async (tx) => {
        const claimed = await tx.emailAuthChallenge.updateMany({
          where: { ...where, expiresAt: { gt: new Date() }, codeHash: digest },
          data: { consumedAt: new Date(), pendingHash: null, pendingName: null },
        });
        if (!claimed.count) return false;
        const current = await tx.user.findUnique({
          where: { id: user.id, deletedAt: null },
          select: { email: true, passwordHash: true },
        });
        if (!current?.passwordHash || accountVersion(current.email, current.passwordHash) !== candidate.pendingHash) return false;
        const changed = await tx.user.updateMany({
          where: { id: user.id, deletedAt: null, email: current.email, passwordHash: current.passwordHash },
          data: { email: candidate.email, emailVerifiedAt: new Date() },
        });
        if (!changed.count) return false;
        await tx.authSession.deleteMany({ where: { userId: user.id } });
        return true;
      });
      if (!updated) throw invalidEmailChange();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BadRequestException('این ایمیل برای حساب دیگری ثبت شده است.');
      }
      throw error;
    }
    return { ok: true };
  }

  @Post('profile')
  update(@Req() request: Parameters<typeof requireUser>[0], @Body() body: UpdateProfileDto) {
    return this.profileService.updateDisplayName(request, body?.displayName);
  }
}
