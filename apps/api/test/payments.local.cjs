const assert = require('node:assert/strict');
const { createHash, createHmac, randomBytes, randomUUID } = require('node:crypto');
const test = require('node:test');

const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, '127.0.0.1');
assert.equal(database.pathname, '/gift_stage_b');

const { createApiApp } = require('../dist/main');
const { prisma } = require('../dist/db');

test('simulated checkout binds ownership, deduplicates requests and settles exactly once', async t => {
  const secret = randomBytes(32).toString('hex');
  const previous = process.env.GIFT_SIMULATED_WEBHOOK_SECRET;
  const previousAdmins = process.env.ADMIN_USER_IDS;
  process.env.GIFT_SIMULATED_WEBHOOK_SECRET = secret;
  const app = await createApiApp();
  t.after(async () => {
    if (previous === undefined) delete process.env.GIFT_SIMULATED_WEBHOOK_SECRET;
    else process.env.GIFT_SIMULATED_WEBHOOK_SECRET = previous;
    if (previousAdmins === undefined) delete process.env.ADMIN_USER_IDS;
    else process.env.ADMIN_USER_IDS = previousAdmins;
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
  async function account(role) {
    const user = await prisma.user.create({ data: { displayName: role } });
    const secret = randomBytes(32).toString('base64url');
    await prisma.authSession.create({ data: { userId: user.id, expiresAt: new Date(Date.now() + 60_000),
      tokenHash: createHash('sha256').update(secret).digest('hex') } });
    return { id: user.id, headers: { cookie: `gift_session=${secret}` } };
  }
  const [owner, coAdmin, admin] = await Promise.all(['میزبان', 'هم‌مدیر', 'ادمین'].map(account));
  await prisma.celebrationMember.createMany({ data: [
    { celebrationId: celebration.id, userId: owner.id, role: 'OWNER' },
    { celebrationId: celebration.id, userId: coAdmin.id, role: 'CO_ADMIN' },
  ] });
  process.env.ADMIN_USER_IDS = admin.id;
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

  const finance = `/owner/celebrations/${slug}/finances`;
  const refunds = finance + '/refunds';
  const adminHeaders = { ...admin.headers, 'x-gift-admin-action': '1' };
  const ask = (amount, requestId = randomUUID()) => ({ paymentId: payment.id, requestId, amount, reason: 'درخواست آزمایشی' });
  const refundRequest = ask('20');
  assert.equal((await post(refunds, refundRequest, coAdmin.headers)).status, 404);
  const response = await post(refunds, refundRequest, owner.headers);
  assert.equal(response.status, 201);
  const refund = await response.json();
  assert.equal(refund.status, 'REQUESTED');
  assert.equal((await (await post(refunds, refundRequest, owner.headers)).json()).id, refund.id);
  const organizerRead = await fetch(origin + refunds + '?payment=' + payment.id, { headers: coAdmin.headers });
  assert.equal((await organizerRead.json()).payment.available, '40');
  const decide = `/admin/refunds/${refund.id}/decision`;
  const approval = { action: 'approve', confirmed: true };
  assert.equal((await fetch(origin + '/admin/refunds', { headers: coAdmin.headers })).status, 403);
  assert.equal((await post(decide, approval, admin.headers)).status, 403);
  assert.equal((await post(decide, { ...approval, confirmed: false }, adminHeaders)).status, 400);
  const approvals = await Promise.all([post(decide, approval, adminHeaders), post(decide, approval, adminHeaders)]);
  assert.deepEqual(approvals.map(item => item.status), [201, 201]);
  assert.equal((await approvals[0].json()).status, 'SUCCEEDED');
  assert.equal(await prisma.adminAuditLog.count({ where: { actorId: admin.id, targetId: refund.id } }), 1);
  let ledger = await (await fetch(origin + finance, { headers: owner.headers })).json();
  assert.deepEqual([ledger.gross, ledger.refunded, ledger.net], ['60', '20', '40']);
  assert.equal(ledger.items.filter(item => item.type === 'REFUND').length, 1);
  assert.equal((await (await fetch(origin + `/celebrations/${slug}`)).json()).gifts.total, '40');
  const dashboard = await (await fetch(origin + '/owner/celebrations', { headers: owner.headers })).json();
  assert.equal(dashboard.find(item => item.slug === slug).collected, '40');
  assert.equal(await prisma.contribution.count({ where: { celebrationId: celebration.id, status: 'PARTIALLY_REFUNDED' } }), 1);

  const competing = await Promise.all([post(refunds, ask('30'), owner.headers), post(refunds, ask('31'), owner.headers)]);
  assert.deepEqual(competing.map(item => item.status).sort(), [201, 409]);
  const reserved = await competing.find(item => item.status === 201).json();
  const rejected = await post(`/admin/refunds/${reserved.id}/decision`, { action: 'reject', confirmed: true }, adminHeaders);
  assert.equal((await rejected.json()).status, 'CANCELLED');
  const remaining = await (await post(refunds, ask('40'), owner.headers)).json();
  const terminal = await post(`/admin/refunds/${remaining.id}/decision`, approval, adminHeaders);
  assert.equal((await terminal.json()).status, 'SUCCEEDED');
  assert.equal((await post(refunds, ask('1'), owner.headers)).status, 409);
  assert.equal(await prisma.contribution.count({ where: { celebrationId: celebration.id, status: 'REFUNDED' } }), 1);
  ledger = await (await fetch(origin + finance, { headers: owner.headers })).json();
  assert.deepEqual([ledger.gross, ledger.refunded, ledger.net], ['60', '60', '0']);
  assert.equal(ledger.items.filter(item => item.type === 'REFUND').length, 2);
});
