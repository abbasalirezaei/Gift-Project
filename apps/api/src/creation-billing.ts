import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export type PlanCode = 'CLASSIC' | 'PREMIUM';
export type Checkout = 'NOW' | 'LATER';
type PlanReader = Pick<Prisma.TransactionClient, 'plan'>;

export const purchaseKey = (slug: string) => `celebration:${slug}`;

export function simulatedCheckoutEnabled() {
  return process.env.NODE_ENV !== 'production' && process.env.GIFT_ENABLE_TEST_CHECKOUT === '1';
}

export async function findCreationQuote(db: PlanReader, code: PlanCode) {
  const plan = await db.plan.findFirst({
    where: { slug: code.toLowerCase(), status: 'ACTIVE' },
    select: { id: true, price: true, currency: true },
  });
  if (code === 'CLASSIC') return { code, id: null, amount: '0', currency: 'IRR', testCheckout: false };
  if (!plan) return null;
  return { code, id: plan.id, amount: plan.price.toString(), currency: plan.currency.trim(), testCheckout: simulatedCheckoutEnabled() };
}

export async function verifyCreationCheckout(db: PlanReader, code: PlanCode, input: {
  checkout: Checkout; amount: unknown; currency: unknown;
}) {
  const quote = await findCreationQuote(db, code);
  if (!quote || quote.amount !== input.amount || quote.currency !== input.currency) {
    throw new ConflictException('قیمت طرح تغییر کرده است. قیمت جدید را بررسی کنید.');
  }
  if (input.checkout === 'NOW' && quote.amount !== '0' && !quote.testCheckout) {
    throw new BadRequestException('پرداخت فوری در دسترس نیست.');
  }
  return quote;
}
