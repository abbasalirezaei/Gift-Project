require('reflect-metadata');
const assert = require('node:assert/strict');
const test = require('node:test');
const { Module, ValidationPipe } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { AuthModule } = require('../dist/features/auth/auth.module');
const { CelebrationsModule } = require('../dist/features/celebrations/celebrations.module');
const { prisma } = require('../dist/db');

class HttpTestModule {}
Module({ imports: [AuthModule, CelebrationsModule] })(HttpTestModule);

test('auth and celebrations modules serve their HTTP contracts', async (t) => {
  const app = await NestFactory.create(HttpTestModule, { logger: false, abortOnError: false });
  t.after(async () => {
    app.getHttpServer().closeAllConnections();
    await app.close();
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ validationError: { target: false, value: false } }));
  await app.listen(0, '127.0.0.1');
  const origin = await app.getUrl();

  await t.test('registration rejects malformed email with a Persian message', async () => {
    const response = await fetch(origin + '/api/auth/register/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 123 }),
    });
    assert.equal(response.status, 400);
    assert.deepEqual((await response.json()).message, ['ایمیل معتبر نیست.']);
  });

  await t.test('owner listing requires a session', async () => {
    const response = await fetch(origin + '/api/owner/celebrations');
    assert.equal(response.status, 401);
    await response.json();
  });

  await t.test('session lookup and owner listing cooperate over HTTP', async (subtest) => {
    const user = { id: 'a1bc20ec-8d99-4c7e-9b23-cd04d8a8b451', email: 'host@example.test', displayName: 'میزبان' };
    const { findFirst } = prisma.authSession;
    const { findMany } = prisma.celebration;
    const { groupBy } = prisma.contribution;
    subtest.after(() => {
      Object.assign(prisma.authSession, { findFirst });
      Object.assign(prisma.celebration, { findMany });
      Object.assign(prisma.contribution, { groupBy });
    });
    prisma.authSession.findFirst = async () => ({ user });
    prisma.celebration.findMany = async ({ where }) => {
      assert.ok(JSON.stringify(where).includes(user.id));
      return [];
    };
    prisma.contribution.groupBy = async () => [];
    const headers = { cookie: 'gift_session=' + 'a'.repeat(43) };
    const me = await fetch(origin + '/api/auth/me', { headers });
    assert.equal(me.status, 200);
    assert.deepEqual(await me.json(), { user });
    const celebrations = await fetch(origin + '/api/owner/celebrations', { headers });
    assert.equal(celebrations.status, 200);
    assert.match(celebrations.headers.get('cache-control'), /\bno-store\b/);
    assert.deepEqual(await celebrations.json(), []);
  });
});
