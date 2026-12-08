import nodemailer from 'nodemailer';
import { prisma } from './db';

export async function sendInvitationEmail(email: string, token: string) {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, WEB_ORIGIN } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) return false;
  try {
    const recipient = await prisma.user.findFirst({
      where: { email, deletedAt: null }, select: { emailNotificationsEnabled: true },
    });
    if (recipient?.emailNotificationsEnabled === false) return false;
    const url = new URL(`/invite/${token}`, WEB_ORIGIN ?? 'http://127.0.0.1:3000');
    const transport = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT ?? 587),
      secure: SMTP_SECURE === 'true',
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
      connectionTimeout: 2500,
      greetingTimeout: 2500,
      socketTimeout: 4000,
    });
    await transport.sendMail({
      from: SMTP_FROM,
      to: email,
      subject: 'دعوت به همکاری در یک جشن',
      text: `برای پاسخ به دعوت با حساب دارای همین ایمیل وارد شوید:\n${url.href}\nاین لینک تا هفت روز معتبر است.`,
    });
    return true;
  } catch {
    return false;
  }
}
