import { createHmac, timingSafeEqual } from 'node:crypto';

export type PaymentOutcome = 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
export type PaymentEvent = {
  id: string;
  reference: string;
  outcome: PaymentOutcome;
  amount: string;
  currency: string;
};

export interface PaymentProvider {
  readonly name: string;
  initiate(payment: { id: string; amount: bigint; currency: string }): { reference: string };
  verifyWebhook(body: unknown, signature: unknown): PaymentEvent | null;
  refund(refund: { id: string; paymentReference: string; amount: bigint; currency: string }):
    { status: 'SUCCEEDED'; reference: string } | { status: 'FAILED'; reason: string };
}

export function paymentOutcome(value: unknown): value is PaymentOutcome {
  return value === 'SUCCEEDED' || value === 'FAILED' || value === 'CANCELLED';
}

class SimulatedPaymentProvider implements PaymentProvider {
  readonly name = 'simulated';

  initiate(payment: { id: string }) {
    return { reference: payment.id };
  }

  refund(refund: { id: string; paymentReference: string; amount: bigint }) {
    if (!refund.paymentReference || refund.amount <= 0n) return { status: 'FAILED' as const, reason: 'درخواست بازپرداخت آزمایشی معتبر نیست.' };
    return { status: 'SUCCEEDED' as const, reference: `refund:${refund.id}` };
  }

  simulate(payment: { providerReference: string; amount: bigint; currency: string }, outcome: PaymentOutcome): PaymentEvent {
    return { id: `checkout:${payment.providerReference}:${outcome}`, reference: payment.providerReference, outcome,
      amount: payment.amount.toString(), currency: payment.currency };
  }

  verifyWebhook(body: unknown, signature: unknown): PaymentEvent | null {
    const secret = process.env.GIFT_SIMULATED_WEBHOOK_SECRET;
    if (!secret || secret.length < 32 || !body || typeof body !== 'object' ||
        typeof signature !== 'string' || !/^[\da-f]{64}$/i.test(signature)) return null;
    const { id, reference, outcome, amount, currency } = body as Partial<PaymentEvent>;
    if (typeof id !== 'string' || !/^[\w:-]{1,120}$/.test(id) || id.startsWith('checkout:') ||
        typeof reference !== 'string' || !/^[\da-f-]{36}$/i.test(reference) || !paymentOutcome(outcome) ||
        typeof amount !== 'string' || !/^[1-9]\d{0,17}$/.test(amount) || typeof currency !== 'string' ||
        !/^[A-Z]{3}$/.test(currency)) return null;
    const event = { id, reference, outcome, amount, currency };
    const expected = createHmac('sha256', secret).update(JSON.stringify(event)).digest();
    return timingSafeEqual(expected, Buffer.from(signature, 'hex')) ? event : null;
  }
}

export const simulatedPaymentProvider = new SimulatedPaymentProvider();
export const paymentProvider: PaymentProvider = simulatedPaymentProvider;
