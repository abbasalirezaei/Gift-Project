const assert = require('node:assert/strict');
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const test = require('node:test');

const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, '127.0.0.1');
assert.equal(database.pathname, '/gift_stage_b');

const { createApiApp } = require('../dist/main');
const { prisma } = require('../dist/db');

test('media attachment relations and public library scope persist over HTTP', async (t) => {
  const app = await createApiApp();
  t.after(async () => { await app.close(); await prisma.$disconnect(); });
  await app.listen(0, '127.0.0.1');
  const root = await app.getUrl();
  const owner = await prisma.user.create({ data: { displayName: 'میزبان آزمایشی' } });
  const token = randomBytes(32).toString('base64url');
  await prisma.authSession.create({ data: { userId: owner.id, tokenHash: createHash('sha256').update(token).digest('hex'),
    expiresAt: new Date(Date.now() + 60_000) } });
  const slug = `stage-c-${randomUUID()}`;
  await prisma.celebration.create({ data: {
    slug, title: 'جشن آزمایشی', occasion: 'OTHER', currency: 'IRR', status: 'ACTIVE', visibility: 'UNLISTED',
    settings: { create: {} }, members: { create: { userId: owner.id, role: 'OWNER' } },
  } });
  async function asset() {
    return prisma.mediaAsset.create({ data: { ownerId: owner.id, storageKey: `stage-c-fixture/${randomUUID()}`,
      storageProvider: 'S3', contentType: 'image/png', status: 'READY', sizeBytes: 32n } });
  }
  async function call(path, { auth = true, body, method = body === undefined ? 'GET' : 'POST', status = 200 } = {}) {
    const response = await fetch(`${root}/api/${path}`, { method, headers: { 'content-type': 'application/json',
      ...(auth ? { cookie: `gift_session=${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    assert.equal(response.status, status, path);
    return response.json();
  }
  const [avatar, cover, attachment] = await Promise.all([asset(), asset(), asset()]);
  await call('media/avatar', { status: 201, body: { mediaId: avatar.id } });
  assert.equal((await call('account')).profile.avatarId, avatar.id);
  await call(`media/celebrations/${slug}/cover`, { status: 201, body: { mediaId: cover.id } });
  const messageId = randomUUID();
  await call(`celebrations/${slug}/messages`, { status: 201, body: { name: 'مریم', text: 'تبریک', requestId: messageId,
    mediaId: attachment.id, visibility: 'PRIVATE_TO_HOST' } });
  assert.equal((await prisma.contributionMessage.findUniqueOrThrow({ where: { contributionId: messageId } })).mediaId, attachment.id);
  assert.deepEqual((await call(`celebrations/${slug}/media`, { auth: false })).items, [{ id: cover.id }]);
  await call(`celebrations/${slug}/media/${attachment.id}`, { auth: false, status: 404 });
  await call(`media/${attachment.id}`, { method: 'DELETE', status: 409 });
  await call(`media/${avatar.id}`, { method: 'DELETE', status: 409 });
});
