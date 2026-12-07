const assert = require('node:assert/strict');
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const { createServer } = require('node:http');
const { once } = require('node:events');
const test = require('node:test');
const { CreateBucketCommand } = require('@aws-sdk/client-s3');
const { chromium } = require('@playwright/test');

const db = new URL(process.env.DATABASE_URL);
const storage = new URL(process.env.S3_ENDPOINT);
assert.equal(db.hostname, '127.0.0.1');
assert.equal(db.pathname, '/gift_stage_b');
assert.equal(storage.hostname, '127.0.0.1');
assert.match(process.env.S3_BUCKET, /^gift-media-test-[a-z0-9-]+$/);

const { createApiApp } = require('../dist/main');
const { prisma } = require('../dist/db');
const { objectStorage } = require('../dist/object-storage');

test('MinIO stores the signed browser upload and returns the original bytes only to the owner', { timeout: 45_000 }, async (t) => {
  await objectStorage.send(new CreateBucketCommand({ Bucket: process.env.S3_BUCKET }));
  const originServer = createServer((_request, reply) => {
    reply.setHeader('content-type', 'text/html');
    reply.end('<!doctype html><title>Media smoke test</title>');
  });
  originServer.listen(0, '127.0.0.1');
  await once(originServer, 'listening');
  t.after(() => new Promise(resolve => originServer.close(resolve)));
  const webOrigin = `http://127.0.0.1:${originServer.address().port}`;
  const app = await createApiApp();
  t.after(async () => { await app.close(); await prisma.$disconnect(); objectStorage.destroy(); });
  await app.listen(0, '127.0.0.1');
  const api = await app.getUrl();
  const hash = data => createHash('sha256').update(data).digest('hex');
  async function session() {
    const user = await prisma.user.create({ data: { displayName: 'حساب آزمایشی رسانه' } });
    const token = randomBytes(32).toString('base64url');
    await prisma.authSession.create({ data: {
      userId: user.id, tokenHash: hash(token), expiresAt: new Date(Date.now() + 60_000),
    } });
    return token;
  }
  const [owner, other] = await Promise.all([session(), session()]);
  async function call(path, token, method = 'GET', body) {
    return fetch(`${api}/api/media/${path}`, { method, headers: {
      cookie: `gift_session=${token}`, 'content-type': 'application/json',
    }, body: body === undefined ? undefined : JSON.stringify(body) });
  }
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aA1sAAAAASUVORK5CYII=', 'base64');
  const id = randomUUID();
  const request = await call('upload-request', owner, 'POST', {
    requestId: id, contentType: 'image/png', originalName: 'smoke.png', sizeBytes: bytes.length, checksumSha256: hash(bytes),
  });
  assert.equal(request.status, 201);
  const upload = await request.json();
  assert.equal(upload.id, id);
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(webOrigin);
  const put = await page.evaluate(async ({ uploadUrl, headers, data }) => {
    const response = await fetch(uploadUrl, { method: 'PUT', headers, body: Uint8Array.from(data) });
    return response.status;
  }, { ...upload, data: [...bytes] });
  assert.equal(put, 200);
  assert.equal((await call(`${id}/complete`, other, 'POST')).status, 404);
  assert.equal((await call(`${id}/complete`, owner, 'POST')).status, 201);
  assert.equal((await call(id, other)).status, 404);
  const ownerRead = await call(id, owner);
  assert.equal(ownerRead.status, 200);
  const { url } = await ownerRead.json();
  const received = await page.evaluate(async signed => {
    const response = await fetch(signed);
    if (!response.ok) throw new Error(`Download failed: ${response.status}`);
    return [...new Uint8Array(await response.arrayBuffer())];
  }, url);
  assert.equal(hash(Buffer.from(received)), hash(bytes));
  assert.equal((await call(id, owner, 'DELETE')).status, 200);
  assert.equal((await call(id, owner)).status, 404);
});
