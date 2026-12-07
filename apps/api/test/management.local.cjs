const assert = require('node:assert/strict');
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const test = require('node:test');

const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, '127.0.0.1');
assert.equal(database.pathname, '/gift_stage_b');

const { createApiApp } = require('../dist/main');
const { prisma } = require('../dist/db');

test('message moderation preserves financial records and organizer scopes', async (t) => {
  const app = await createApiApp();
  t.after(async () => { await app.close(); await prisma.$disconnect(); });
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  async function account(displayName) {
    const user = await prisma.user.create({ data: { displayName } });
    const token = randomBytes(32).toString('base64url');
    await prisma.authSession.create({ data: {
      userId: user.id, tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
    } });
    return { ...user, token };
  }
  const [owner, coAdmin, outsider] = await Promise.all(['میزبان آزمایشی', 'هم‌مدیر آزمایشی', 'بازدیدکننده'].map(account));
  const slug = `moderation-${randomUUID()}`;
  const celebration = await prisma.celebration.create({ data: {
    slug, title: 'جشن آزمایشی', occasion: 'OTHER', currency: 'IRR', status: 'ACTIVE', visibility: 'UNLISTED',
    members: { create: [{ userId: owner.id, role: 'OWNER' }, { userId: coAdmin.id, role: 'CO_ADMIN' }] },
  } });
  const contribution = await prisma.contribution.create({ data: {
    celebrationId: celebration.id, type: 'FINANCIAL', status: 'CONFIRMED', amount: 12000n, anonymous: true,
    guestName: 'نام محرمانه', message: { create: { body: 'تبریک عمومی', visibility: 'PUBLIC' } },
    payments: { create: { provider: 'fixture', amount: 12000n, currency: 'IRR', status: 'SUCCEEDED',
      idempotencyKey: randomUUID(), transactions: { create: { provider: 'fixture', type: 'CAPTURE' } },
    } },
  } });
  async function call(path, status, user, body) {
    const response = await fetch(`${base}/api/${path}`, { method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(user ? { cookie: `gift_session=${user.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) });
    assert.equal(response.status, status, path);
    return response.json();
  }
  const manage = `owner/celebrations/${slug}`;
  const endpoint = `${manage}/moderation/${contribution.id}`;
  const wall = `celebrations/${slug}/wall`;
  await call(endpoint, 404, outsider, { action: 'hide' });
  await call(`${manage}/participants`, 404, outsider);
  assert.equal((await call(`${manage}/participants`, 200, coAdmin)).owner, false);
  await call(endpoint, 201, coAdmin, { action: 'pin' });
  assert.equal((await call(wall, 200)).pinned[0].author, 'ناشناس');
  await call(endpoint, 201, owner, { action: 'hide' });
  assert.deepEqual((await call(wall, 200)).items, []);
  await call(endpoint, 201, owner, { action: 'restore' });
  assert.equal((await call(wall, 200)).items[0].id, contribution.id);
  await call(endpoint, 400, owner, { action: 'remove' });
  await call(endpoint, 201, owner, { action: 'remove', confirmed: true });
  assert.deepEqual((await call(wall, 200)).items, []);
  const managed = await call(`${manage}/moderation`, 200, owner);
  assert.equal(managed.items[0].body, null);
  const entries = await call(`${manage}/contributions?type=FINANCIAL&status=CONFIRMED`, 200, owner);
  assert.equal(entries.items[0].amount, '12000');
  assert.equal(entries.items[0].author, 'ناشناس');
  assert.equal(await prisma.paymentTransaction.count({ where: { payment: { contributionId: contribution.id } } }), 1);
});
