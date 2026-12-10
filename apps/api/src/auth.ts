import { Inject, BadRequestException, Body, Controller, Get, HttpException, HttpStatus, Post, Req, Res, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createHash, createHmac, randomInt, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { prisma } from './db';
import { RegistrationRequestDto, RequestEmailCodeDto } from './features/auth/auth.dto';
import { AuthService, SESSION_COOKIE as COOKIE, cookieToken, requireUser as lookupSession } from './features/auth/auth.service';
import { RequiresSession } from './features/auth/session.guard';
import { claimPendingGifts } from './wallet-gifts';
export { cookieToken };

export async function requireUser(request: RequestLike) {
  return lookupSession(request);
}

type RequestLike = { ip?: string; headers: { cookie?: string } };
type ResponseLike = {
  cookie(name: string, value: string, options: Record<string, unknown>): void;
  clearCookie(name: string, options: Record<string, unknown>): void;
};

export const codeLifetimeMs = 10 * 60 * 1000;
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new ServiceUnavailableException('Authentication is not configured');
  return value;
}

export function normalizeEmail(value: unknown) {
  if (typeof value !== 'string') throw new BadRequestException('ایمیل معتبر نیست.');
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@,;:<>"()\\]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(email)) throw new BadRequestException('ایمیل معتبر نیست.');
  return email;
}

export const hashCode = (challenge: string, code: string) => createHmac('sha256', secret()).update(`${challenge}:${code}`).digest('hex');
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

async function derivePassword(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => error ? reject(error) : resolve(key));
  });
}

async function encodePassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const key = await derivePassword(password, salt);
  return `scrypt-v1:${salt}:${key.toString('hex')}`;
}

export async function passwordMatches(password: string, encoded: string | null) {
  const parts = /^scrypt-v1:([0-9a-f]{32}):([0-9a-f]{128})$/.exec(encoded ?? '');
  const key = await derivePassword(password, parts?.[1] ?? '0'.repeat(32));
  return timingSafeEqual(key, Buffer.from(parts?.[2] ?? '0'.repeat(128), 'hex')) && !!parts;
}

export async function throttle(scope: string, identity: string, limit: number) {
  const key = hashToken(scope + ':' + identity);
  const updated = await prisma.$executeRaw`
    INSERT INTO "AuthThrottle" ("key","attempts","expiresAt") VALUES (${key},1,NOW() + INTERVAL '15 minutes')
    ON CONFLICT ("key") DO UPDATE SET
      "attempts" = CASE WHEN "AuthThrottle"."expiresAt" <= NOW() THEN 1 ELSE "AuthThrottle"."attempts" + 1 END,
      "expiresAt" = CASE WHEN "AuthThrottle"."expiresAt" <= NOW() THEN EXCLUDED."expiresAt" ELSE "AuthThrottle"."expiresAt" END
    WHERE "AuthThrottle"."expiresAt" <= NOW() OR "AuthThrottle"."attempts" < ${limit}`;
  if (!updated) throw new HttpException('درخواست‌های زیادی ثبت شده است. کمی بعد تلاش کنید.', HttpStatus.TOO_MANY_REQUESTS);
}

export function validateCode(value: unknown) {
  if (typeof value !== 'string' || !/^\d{6}$/.test(value)) throw new BadRequestException('کد باید شش رقم باشد.');
  return value;
}

const invalidCode = () => new UnauthorizedException('کد نامعتبر یا منقضی شده است.');
const accountFields = { id: true, email: true, displayName: true } as const;

async function setSession(userId: string, response: ResponseLike) {
  const token = randomBytes(32).toString('base64url');
  await prisma.$transaction(async tx => {
    const active = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "User" WHERE id = ${userId}::uuid AND "deletedAt" IS NULL AND "blockedAt" IS NULL FOR UPDATE
    `;
    if (!active.length) throw new UnauthorizedException();
    await tx.authSession.create({ data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + sessionLifetimeMs) } });
  });
  response.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: sessionLifetimeMs, path: '/' });
}

export async function deliverCode(email: string, code: string, purpose: 'login' | 'register' | 'reset' | 'email-change' = 'login') {
  const action = { login: 'ورود', register: 'تأیید ثبت‌نام', reset: 'بازیابی رمز عبور', 'email-change': 'تغییر ایمیل' }[purpose];
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
    if (process.env.NODE_ENV === 'production') throw new ServiceUnavailableException('Email delivery is not configured');
    console.info(`[auth:development] OTP for ${email}: ${code}`);
    return 'development_console' as const;
  }
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT ?? 587),
    secure: SMTP_SECURE === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  });
  await transport.sendMail({
    from: SMTP_FROM,
    to: email,
    subject: `کد ${action} هم‌هدیه`,
    text: `کد ${action} شما: ${code}\nاین کد تا ۱۰ دقیقه معتبر است. اگر شما درخواست نداده‌اید، این پیام را نادیده بگیرید.`,
  });
  return 'email' as const;
}

export const registrationSettingKey = 'publicRegistration';

export async function publicRegistrationEnabled() {
  const setting = await prisma.systemSetting.findUnique({ where: { key: registrationSettingKey } });
  return setting?.enabled ?? true;
}

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}
  @Post('register/request')
  async register(@Body() body: RegistrationRequestDto, @Req() request: RequestLike) {
    const email = normalizeEmail(body?.email);
    const name = typeof body?.displayName === 'string' ? body.displayName.trim() : '';
    if (!name || name.length > 100) throw new BadRequestException('نام نمایشی باید بین ۱ تا ۱۰۰ کاراکتر باشد.');
    if (typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 128) {
      throw new BadRequestException('رمز عبور باید بین ۱۲ تا ۱۲۸ کاراکتر باشد.');
    }
    await throttle('issue-ip', request.ip ?? '', 60);
    await throttle('register', email, 3);
    if (!await publicRegistrationEnabled()) {
      throw new ServiceUnavailableException('ثبت‌نام حساب جدید موقتاً متوقف است.');
    }
    await prisma.emailAuthChallenge.deleteMany({ where: { expiresAt: { lt: new Date() }, purpose: 'REGISTER' } });
    const id = randomUUID();
    const code = randomInt(100000, 1000000).toString();
    await prisma.emailAuthChallenge.create({ data: {
      id, email, purpose: 'REGISTER', pendingName: name, pendingHash: await encodePassword(body.password),
      codeHash: hashCode(id, code), expiresAt: new Date(Date.now() + codeLifetimeMs),
    } });
    try {
      const delivery = await deliverCode(email, code, 'register');
      return { ok: true, registrationId: id, ...(delivery === 'development_console' ? { developmentDelivery: true } : {}) };
    } catch {
      await prisma.emailAuthChallenge.deleteMany({ where: { id } });
      throw new ServiceUnavailableException('ارسال ایمیل تأیید انجام نشد.');
    }
  }

  @Post('register/verify')
  async completeRegistration(@Body() body: { email?: unknown; registrationId?: unknown; code?: unknown }) {
    const email = normalizeEmail(body?.email);
    const code = validateCode(body?.code);
    if (typeof body.registrationId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(body.registrationId)) throw invalidCode();
    const where = { id: body.registrationId, email, purpose: 'REGISTER', consumedAt: null, attempts: { lt: 5 }, expiresAt: { gt: new Date() } };
    const digest = hashCode(body.registrationId, code);
    const result = await prisma.$transaction(async (tx) => {
      const claimed = await tx.emailAuthChallenge.updateMany({ where: { ...where, codeHash: digest }, data: { consumedAt: new Date() } });
      if (!claimed.count) {
        await tx.emailAuthChallenge.updateMany({ where: { ...where, codeHash: { not: digest } }, data: { attempts: { increment: 1 } } });
        return 'invalid';
      }
      const pending = await tx.emailAuthChallenge.findUniqueOrThrow({ where: { id: where.id } });
      if (!pending.pendingHash || !pending.pendingName) return 'invalid';
      const data = { passwordHash: pending.pendingHash, displayName: pending.pendingName, emailVerifiedAt: new Date() };
      const created = await tx.user.createMany({ data: [{ ...data, email }], skipDuplicates: true });
      // A verified legacy user can enroll a password without replacing the user or their celebrations.
      const upgraded = await tx.user.updateMany({ where: { email, passwordHash: null, deletedAt: null }, data });
      await tx.emailAuthChallenge.update({ where: { id: pending.id }, data: { pendingHash: null, pendingName: null } });
      if (created.count === 1 || upgraded.count === 1) {
        const account = await tx.user.findUniqueOrThrow({ where: { email }, select: { id: true, blockedAt: true } });
        if (!account.blockedAt) await claimPendingGifts(tx, account.id, email);
      }
      return created.count === 1 || upgraded.count === 1 ? 'registered' : 'existing';
    });
    if (result === 'invalid') throw invalidCode();
    if (result === 'existing') {
      throw new BadRequestException('برای این ایمیل قبلاً حساب ساخته شده است. از صفحهٔ ورود با رمز حساب وارد شوید.');
    }
    return { ok: true };
  }

  @Post('password/reset/request')
  async requestPasswordReset(@Body() body: RequestEmailCodeDto, @Req() request: RequestLike) {
    const email = normalizeEmail(body?.email);
    await throttle('issue-ip', request.ip ?? '', 60);
    await throttle('reset-email', email, 3);
    const resetId = randomUUID();
    const user = await prisma.user.findFirst({
      where: { email, deletedAt: null, emailVerifiedAt: { not: null }, passwordHash: { not: null } },
      select: { id: true, passwordHash: true },
    });
    if (user?.passwordHash) {
      const code = randomInt(100000, 1000000).toString();
      await prisma.emailAuthChallenge.deleteMany({ where: { email, purpose: 'RESET', expiresAt: { lte: new Date() } } });
      await prisma.emailAuthChallenge.create({ data: {
        id: resetId, email, purpose: 'RESET', codeHash: hashCode(resetId, code),
        pendingName: user.id, pendingHash: hashToken(user.passwordHash),
        expiresAt: new Date(Date.now() + codeLifetimeMs),
      } });
      try {
        await deliverCode(email, code, 'reset');
      } catch {
        await prisma.emailAuthChallenge.deleteMany({ where: { id: resetId } });
      }
    }
    return { ok: true, resetId };
  }

  @Post('password/reset/verify')
  async resetPassword(@Body() body: { email?: unknown; resetId?: unknown; code?: unknown; password?: unknown }, @Req() request: RequestLike) {
    const email = normalizeEmail(body?.email);
    const code = validateCode(body?.code);
    const { resetId, password } = body;
    if (typeof resetId !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(resetId)) throw invalidCode();
    if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
      throw new BadRequestException('رمز عبور باید بین ۱۲ تا ۱۲۸ کاراکتر باشد.');
    }
    await throttle('reset-verify-ip', request.ip ?? '', 60);
    const where = { id: resetId, email, purpose: 'RESET', consumedAt: null, attempts: { lt: 5 }, expiresAt: { gt: new Date() } };
    const digest = hashCode(resetId, code);
    const candidate = await prisma.emailAuthChallenge.findFirst({ where: { ...where, codeHash: digest } });
    if (!candidate) {
      await prisma.emailAuthChallenge.updateMany({ where: { ...where, codeHash: { not: digest } }, data: { attempts: { increment: 1 } } });
      throw invalidCode();
    }
    const passwordHash = await encodePassword(password);
    const changed = await prisma.$transaction(async (tx) => {
      const claimed = await tx.emailAuthChallenge.updateMany({
        where: { ...where, expiresAt: { gt: new Date() }, codeHash: digest },
        data: { consumedAt: new Date(), pendingName: null, pendingHash: null },
      });
      if (!claimed.count || !candidate.pendingName || !candidate.pendingHash) return false;
      const user = await tx.user.findFirst({
        where: { id: candidate.pendingName, email, deletedAt: null, emailVerifiedAt: { not: null } },
        select: { id: true, passwordHash: true },
      });
      if (!user?.passwordHash || hashToken(user.passwordHash) !== candidate.pendingHash) return false;
      const updated = await tx.user.updateMany({
        where: { id: user.id, email, deletedAt: null, emailVerifiedAt: { not: null }, passwordHash: user.passwordHash },
        data: { passwordHash },
      });
      if (!updated.count) return false;
      await tx.authSession.deleteMany({ where: { userId: user.id } });
      return true;
    });
    if (!changed) throw invalidCode();
    return { ok: true };
  }

  @Post('password/login')
  async passwordLogin(@Body() body: { email?: unknown; password?: unknown }, @Req() request: RequestLike, @Res({ passthrough: true }) response: ResponseLike) {
    const email = normalizeEmail(body?.email);
    const invalid = () => new UnauthorizedException('ایمیل یا رمز عبور صحیح نیست.');
    if (typeof body?.password !== 'string' || body.password.length > 128) throw invalid();
    await throttle('login-ip', request.ip ?? '', 120);
    await throttle('login-email', email, 15);
    const record = await prisma.user.findFirst({ where: { email, deletedAt: null, blockedAt: null }, select: { ...accountFields, passwordHash: true } });
    if (!await passwordMatches(body.password, record?.passwordHash ?? null) || !record) throw invalid();
    await setSession(record.id, response);
    return { user: { id: record.id, displayName: record.displayName, email: record.email } };
  }

  @Post('email/request')
  async requestCode(@Body() body: RequestEmailCodeDto, @Req() request: RequestLike) {
    const email = normalizeEmail(body?.email);
    await throttle('issue-ip', request.ip ?? '', 60);
    await throttle('legacy-email', email, 3);

    const code = randomInt(100000, 1000000).toString();
    const challenge = await prisma.emailAuthChallenge.create({
      data: { email, codeHash: hashCode(email, code), expiresAt: new Date(Date.now() + codeLifetimeMs) },
    });
    try {
      const delivery = await deliverCode(email, code);
      return { ok: true, message: 'اگر ایمیل معتبر باشد، کد ورود ارسال می‌شود.', ...(delivery === 'development_console' ? { developmentDelivery: true } : {}) };
    } catch (error) {
      await prisma.emailAuthChallenge.delete({ where: { id: challenge.id } }).catch(() => undefined);
      throw error;
    }
  }

  @Post('email/verify')
  async verify(@Body() body: { email?: unknown; code?: unknown }, @Res({ passthrough: true }) response: ResponseLike) {
    const email = normalizeEmail(body?.email);
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    if (!/^\d{6}$/.test(code)) throw new BadRequestException('کد باید شش رقم باشد.');
    const challenge = await prisma.emailAuthChallenge.findFirst({ where: { email, purpose: 'LOGIN' }, orderBy: { createdAt: 'desc' } });
    if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date() || challenge.attempts >= 5) throw invalidCode();
    const active = { id: challenge.id, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } };
    const actual = Buffer.from(hashCode(email, code), 'hex');
    const expected = Buffer.from(challenge.codeHash, 'hex');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      await prisma.emailAuthChallenge.updateMany({ where: active, data: { attempts: { increment: 1 } } });
      throw new UnauthorizedException('کد نامعتبر یا منقضی شده است.');
    }

    const claimed = await prisma.emailAuthChallenge.updateMany({ where: active, data: { consumedAt: new Date() } });
    if (!claimed.count) throw invalidCode();
    const user = await prisma.user.findFirst({ where: { email, deletedAt: null, blockedAt: null, passwordHash: null }, select: accountFields });
    if (!user) throw new UnauthorizedException('برای ورود، ثبت‌نام کنید یا از رمز عبور حساب خود استفاده کنید.');
    await setSession(user.id, response);
    return { user };
  }

  @Get('me')
  @RequiresSession()
  async me(@Req() request: RequestLike) {
    return { user: await this.authService.requireUser(request) };
  }

  @Post('logout')
  async logout(@Req() request: RequestLike, @Res({ passthrough: true }) response: ResponseLike) {
    const token = cookieToken(request);
    if (token) await prisma.authSession.deleteMany({ where: { tokenHash: hashToken(token) } });
    response.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  }
}
