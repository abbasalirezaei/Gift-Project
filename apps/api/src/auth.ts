import { BadRequestException, Body, Controller, Get, HttpException, HttpStatus, Post, Req, Res, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createHash, createHmac, randomInt, randomBytes, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { prisma } from './db';

type RequestLike = { headers: { cookie?: string } };
type ResponseLike = {
  cookie(name: string, value: string, options: Record<string, unknown>): void;
  clearCookie(name: string, options: Record<string, unknown>): void;
};

const COOKIE = 'gift_session';
const codeLifetimeMs = 10 * 60 * 1000;
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new ServiceUnavailableException('Authentication is not configured');
  return value;
}

function normalizeEmail(value: unknown) {
  if (typeof value !== 'string') throw new BadRequestException('ایمیل معتبر نیست.');
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('ایمیل معتبر نیست.');
  return email;
}

const hashCode = (email: string, code: string) => createHmac('sha256', secret()).update(`${email}:${code}`).digest('hex');
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

async function deliverCode(email: string, code: string) {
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
    subject: 'کد ورود به هم‌هدیه',
    text: `کد ورود شما: ${code}\nاین کد تا ۱۰ دقیقه معتبر است. اگر شما درخواست نداده‌اید، این پیام را نادیده بگیرید.`,
    html: `<div dir="rtl" style="font-family:Tahoma,sans-serif"><h2>ورود به هم‌هدیه</h2><p>کد ورود شما:</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px">${code}</p><p>این کد تا ۱۰ دقیقه معتبر است.</p></div>`,
  });
  return 'email' as const;
}

function cookieToken(req: RequestLike) {
  return req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{43})(?:;|$)`))?.[1] ?? null;
}

export async function requireUser(request: RequestLike) {
  const token = cookieToken(request);
  if (!token) throw new UnauthorizedException();
  const session = await prisma.authSession.findFirst({
    where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() }, user: { deletedAt: null } },
    select: { user: { select: { id: true, email: true, displayName: true } } },
  });
  if (!session) throw new UnauthorizedException();
  return session.user;
}

@Controller('auth')
export class AuthController {
  @Post('email/request')
  async requestCode(@Body() body: { email?: unknown }) {
    const email = normalizeEmail(body?.email);
    const since = new Date(Date.now() - 15 * 60 * 1000);
    const recent = await prisma.emailAuthChallenge.count({ where: { email, createdAt: { gte: since } } });
    if (recent >= 3) throw new HttpException({ message: 'درخواست‌های زیادی ثبت شده است. ۱۵ دقیقه بعد دوباره تلاش کنید.', retryAfterSeconds: 900 }, HttpStatus.TOO_MANY_REQUESTS);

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
    const challenge = await prisma.emailAuthChallenge.findFirst({ where: { email, consumedAt: null }, orderBy: { createdAt: 'desc' } });
    if (!challenge || challenge.expiresAt <= new Date() || challenge.attempts >= 5) throw new UnauthorizedException('کد نامعتبر یا منقضی شده است.');
    const actual = Buffer.from(hashCode(email, code), 'hex');
    const expected = Buffer.from(challenge.codeHash, 'hex');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      await prisma.emailAuthChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
      throw new UnauthorizedException('کد نامعتبر یا منقضی شده است.');
    }

    const rawToken = randomBytes(32).toString('base64url');
    const session = await prisma.$transaction(async (tx) => {
      await tx.emailAuthChallenge.update({ where: { id: challenge.id }, data: { consumedAt: new Date() } });
      const user = await tx.user.upsert({
        where: { email },
        update: {},
        create: { email, displayName: email.split('@')[0] },
        select: { id: true, email: true, displayName: true },
      });
      await tx.authSession.create({ data: { userId: user.id, tokenHash: hashToken(rawToken), expiresAt: new Date(Date.now() + sessionLifetimeMs) } });
      return user;
    });
    response.cookie(COOKIE, rawToken, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: sessionLifetimeMs, path: '/' });
    return { user: session };
  }

  @Get('me')
  async me(@Req() request: RequestLike) {
    return { user: await requireUser(request) };
  }

  @Post('logout')
  async logout(@Req() request: RequestLike, @Res({ passthrough: true }) response: ResponseLike) {
    const token = cookieToken(request);
    if (token) await prisma.authSession.deleteMany({ where: { tokenHash: hashToken(token) } });
    response.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  }
}
