const assert = require('node:assert/strict');
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const test = require('node:test');

assert.equal(new URL(process.env.DATABASE_URL).pathname, '/gift_stage_b');
assert.equal(process.env.REDIS_HOST, '127.0.0.1');
assert.ok(Number(process.env.REDIS_PORT) > 1024 && Number(process.env.REDIS_PORT) !== 6379);

const { createApiApp } = require('../dist/main');
const { prisma } = require('../dist/db');
const { enqueueDueDeliveries, startDeliveryWorker } = require('../dist/scheduled-delivery-worker');
const { notificationsQueue } = require('../dist/background-queue');

test('scheduled delivery is scoped to the owner and only the current job can mark it sent', async t => {
  const app = await createApiApp();
  const worker = startDeliveryWorker();
  t.after(async () => { await worker.close(); await app.close(); await prisma.$disconnect(); });
  await app.listen(0, '127.0.0.1');
  await worker.waitUntilReady();
  const slug = `delivery-${randomUUID()}`;
  const credentials = await Promise.all(['OWNER', 'CO_ADMIN'].map(async role => {
    const user = await prisma.user.create({ data: { displayName: role } });
    const token = randomBytes(32).toString('base64url');
    await prisma.authSession.create({ data: { userId: user.id, expiresAt: new Date(Date.now() + 120_000),
      tokenHash: createHash('sha256').update(token).digest('hex') } });
    return { token, userId: user.id, role };
  }));
  const [owner, coAdmin] = credentials;
  const celebration = await prisma.celebration.create({
    data: { slug, title: 'جشن تحویل آزمایشی', occasion: 'OTHER', currency: 'IRR', status: 'ACTIVE',
      members: { create: credentials.map(({ userId, role }) => ({ userId, role })) } },
  });
  const url = `${await app.getUrl()}/api/owner/celebrations/${slug}/delivery`;
  async function send(expected, member, body) {
    const response = await fetch(url, { method: body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', ...(member ? { cookie: `gift_session=${member.token}` } : {}) },
      body: body && JSON.stringify(body) });
    assert.equal(response.status, expected);
    return response.json();
  }
  await send(401);
  await send(404, coAdmin);
  const first = { action: 'schedule', previous: null, requestId: randomUUID(), scheduledFor: new Date(Date.now() + 60_000).toISOString() };
  const scheduled = await send(201, owner, first);
  assert.equal(scheduled.delivery.status, 'SCHEDULED');
  assert.deepEqual(await send(201, owner, first), scheduled);
  const second = { ...first, requestId: randomUUID(), previous: first.requestId, scheduledFor: new Date(Date.now() + 90_000).toISOString() };
  await send(201, owner, second);
  await send(409, owner, { action: 'cancel', previous: first.requestId, requestId: randomUUID() });
  const cancelled = { action: 'cancel', previous: second.requestId, requestId: randomUUID() };
  await send(201, owner, cancelled);
  assert.equal((await send(200, owner)).delivery.status, 'CANCELLED');
  const record = await prisma.scheduledDelivery.findUniqueOrThrow({ where: { celebrationId: celebration.id } });
  const obsolete = await notificationsQueue.add('celebration-delivery', { id: record.id, idempotencyKey: second.requestId });
  const retryUntil = async check => {
    for (let attempt = 0; attempt < 60; attempt++) {
      if (await check()) return;
      await delay(100);
    }
    assert.fail('Delivery worker did not settle the job');
  };
  await retryUntil(async () => await obsolete.isCompleted());
  assert.equal((await send(200, owner)).delivery.status, 'CANCELLED');
  const immediate = { action: 'send', previous: cancelled.requestId, requestId: randomUUID() };
  await send(201, owner, immediate);
  await enqueueDueDeliveries();
  await retryUntil(async () => (await send(200, owner)).delivery.status === 'SENT');
  assert.ok((await send(200, owner)).delivery.deliveredAt);
  assert.equal((await prisma.scheduledDelivery.findUniqueOrThrow({ where: { id: record.id } })).attempts, 1);
  await send(409, owner, { action: 'cancel', previous: immediate.requestId, requestId: randomUUID() });
});
