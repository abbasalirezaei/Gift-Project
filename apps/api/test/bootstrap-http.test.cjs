const assert = require('node:assert/strict');
const test = require('node:test');
const { createApiApp } = require('../dist/main');
const { validateEnvironment } = require('../dist/database-env');

test('the API bootstrap applies Helmet, CORS, and the request limit', async (t) => {
  const environment = validateEnvironment({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://gift:fixture@127.0.0.1:5432/gift',
  });
  const app = await createApiApp(environment, 1);
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const url = `${await app.getUrl()}/api/owner/celebrations`;
  const options = { headers: { origin: environment.webOrigin } };
  const first = await fetch(url, options);
  assert.equal(first.status, 401);
  assert.equal(first.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(first.headers.get('access-control-allow-origin'), environment.webOrigin);
  assert.equal(first.headers.get('cache-control'), 'private, no-store');
  const limited = await fetch(url, options);
  assert.equal(limited.status, 429);
  assert.match((await limited.json()).message, /درخواست‌های زیادی/);
});
