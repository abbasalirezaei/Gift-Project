const assert = require('node:assert/strict');
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const test = require('node:test');

const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, '127.0.0.1');
assert.equal(database.pathname, '/gift_stage_b');

const { createApiApp } = require('../dist/main');
const { expireCelebrations } = require('../dist/celebration-lifecycle');
const { prisma } = require('../dist/db');

test('owner close, advance expiry, and archive preserve records and cancel pending delivery', async (t) => {
  const app = await createApiApp();
  t.after(async () => { await app.close(); await prisma.$disconnect(); });
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const owner = await prisma.user.create({ data: { displayName: 'میزبان آزمایشی' } });
  const token = randomBytes(32).toString('base64url');
  await prisma.authSession.create({ data: {
    userId: owner.id, tokenHash: createHash('sha256').update(token).digest('hex'),
    expiresAt: new Date(Date.now() + 60_000),
  } });
  const slug = `stage-d-${randomUUID()}`;
  const record = await prisma.celebration.create({ data: {
    slug, title: 'جشن آزمایشی', occasion: 'OTHER', currency: 'IRR', status: 'ACTIVE', visibility: 'UNLISTED',
    settings: { create: {} }, members: { create: { userId: owner.id, role: 'OWNER' } },
    scheduledDelivery: { create: { idempotencyKey: randomUUID(), scheduledFor: new Date(Date.now() + 86_400_000) } },
  } });
  async function call(path, status, body, auth = true) {
    const response = await fetch(`${base}/api/${path}`, { method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(auth ? { cookie: `gift_session=${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) });
    assert.equal(response.status, status, path);
    return response.json();
  }
  const managed = `owner/celebrations/${slug}`;
  const publicPath = `celebrations/${slug}`;
  await call(managed + '/close', 400, {});
  await call(managed + '/close', 401, { confirmed: true }, false);
  const { expiresAt } = await call(managed + '/expiration', 201, { days: 2 });
  assert.equal((await call(managed, 200)).expiresAt, expiresAt);
  await call(publicPath, 200, undefined, false);
  await prisma.celebration.update({ where: { id: record.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  await call(publicPath, 404, undefined, false);
  await call(publicPath + '/messages', 404, { name: 'مریم', text: 'تبریک' }, false);
  await expireCelebrations();
  const expired = await prisma.celebration.findUniqueOrThrow({ where: { id: record.id }, include: { scheduledDelivery: true } });
  assert.equal(expired.status, 'CLOSED');
  assert.equal(expired.scheduledDelivery.status, 'CANCELLED');
  assert.equal(expired.archivedAt, null);
  await call(managed + '/close', 201, { confirmed: true });
  await call(managed + '/archive', 201, { confirmed: true });
  const archived = await call(managed, 200);
  assert.ok(archived.archivedAt);
  assert.equal(archived.createdAt, record.createdAt.toISOString());
  await call(managed + '/archive', 201, { confirmed: true });
  assert.equal((await call(managed, 200)).archivedAt, archived.archivedAt);
});
