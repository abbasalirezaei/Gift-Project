const assert = require('node:assert/strict');
const { createHmac, randomBytes, randomUUID } = require('node:crypto');
const test = require('node:test');

const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, '127.0.0.1');
assert.equal(database.pathname, '/gift_stage_b');

const { createApiApp } = require('../dist/main');
const { prisma } = require('../dist/db');

test('simulated checkout binds ownership, deduplicates requests and settles exactly once', async t => {
  const secret = randomBytes(32).toString('hex');
  const previous = process.env.GIFT_SIMULATED_WEBHOOK_SECRET;
  process.env.GIFT_SIMULATED_WEBHOOK_SECRET = secret;
  const app = await createApiApp();
  t.after(async () => {
    if (previous === undefined) delete process.env.GIFT_SIMULATED_WEBHOOK_SECRET;
    else process.env.GIFT_SIMULATED_WEBHOOK_SECRET = previous;
    await app.close();
    await prisma.$disconnect();
  });
  await app.listen(0, '127.0.0.1');
  const origin = (await app.getUrl()) + '/api';
  const slug = `payment-${randomUUID()}`;
  const celebration = await prisma.celebration.create({
    data: { slug, title: 'جشن پرداخت آزمایشی', occasion: 'OTHER', currency: 'IRR', status: 'ACTIVE',
      visibility: 'UNLISTED', goalAmount: 100n, settings: { create: { overfundingEnabled: false } } },
  });
  const token = randomBytes(32).toString('base64url');
  const paymentPath = `/celebrations/${slug}/payments`;
  const post = (path, body, headers = { 'x-gift-checkout-token': token }) => fetch(origin + path, {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const paymentRequest = { requestId: randomUUID(), amount: '60', anonymous: true };
  const concurrently = await Promise.all([post(paymentPath, paymentRequest), post(paymentPath, paymentRequest)]);
  assert.deepEqual(concurrently.map(response => response.status), [201, 201]);
  const [payment, repeated] = await Promise.all(concurrently.map(response => response.json()));
  assert.deepEqual(payment, repeated);
  assert.equal(payment.status, 'PENDING');
  assert.equal(payment.checkoutTokenHash, undefined);
  assert.equal((await post(paymentPath, { ...paymentRequest, amount: '70' })).status, 409);
  const detail = `${paymentPath}/${payment.id}`;
  assert.equal((await fetch(origin + detail)).status, 401);
  assert.equal((await fetch(origin + detail, { headers: { 'x-gift-checkout-token': randomBytes(32).toString('base64url') } })).status, 404);
  const secondResponse = await post(paymentPath, { ...paymentRequest, requestId: randomUUID() });
  assert.equal(secondResponse.status, 201);
  const second = await secondResponse.json();
  const event = { id: randomUUID(), reference: payment.id, outcome: 'SUCCEEDED', amount: '60', currency: 'IRR' };
  const webhook = '/payments/webhooks/simulated';
  const sign = value => createHmac('sha256', secret).update(JSON.stringify(value)).digest('hex');
  assert.equal((await post(webhook, event, { 'x-gift-payment-signature': '0'.repeat(64) })).status, 401);
  assert.equal((await post(webhook, { ...event, amount: '61' }, { 'x-gift-payment-signature': sign(event) })).status, 401);
  assert.equal((await post(webhook, event, { 'x-gift-payment-signature': sign(event) })).status, 201);
  assert.equal((await post(webhook, event, { 'x-gift-payment-signature': sign(event) })).status, 201);
  assert.equal((await post(detail + '/simulate', { outcome: 'FAILED' })).status, 409);
  const blocked = await post(`${paymentPath}/${second.id}/simulate`, { outcome: 'SUCCEEDED' });
  assert.equal((await blocked.json()).status, 'FAILED');
  assert.equal((await post(paymentPath, { requestId: randomUUID(), amount: '50' })).status, 409);
  const third = await (await post(paymentPath, { requestId: randomUUID(), amount: '25' })).json();
  const cancelled = await post(`${paymentPath}/${third.id}/simulate`, { outcome: 'CANCELLED' });
  assert.equal((await cancelled.json()).status, 'CANCELLED');
  assert.equal(await prisma.paymentTransaction.count({ where: { payment: { contribution: { celebrationId: celebration.id } }, type: 'CAPTURE' } }), 1);
  assert.equal(await prisma.contribution.count({ where: { celebrationId: celebration.id, status: 'CONFIRMED' } }), 1);
  await prisma.celebrationSettings.update({ where: { celebrationId: celebration.id }, data: { requireAccount: true } });
  assert.equal((await post(paymentPath, { requestId: randomUUID(), amount: '10' })).status, 401);
});
