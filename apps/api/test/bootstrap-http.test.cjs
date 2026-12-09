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

test('the API serves OpenAPI docs outside production and documents session authentication', async (t) => {
  const environment = validateEnvironment({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://gift:fixture@127.0.0.1:5432/gift',
  });
  const app = await createApiApp(environment);
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const origin = await app.getUrl();

  const docs = await fetch(`${origin}/api/docs`);
  assert.equal(docs.status, 200);
  assert.equal(docs.headers.get('content-security-policy'), null);

  const response = await fetch(`${origin}/api/openapi.json`);
  assert.equal(response.status, 200);
  const document = await response.json();
  assert.ok(Object.keys(document.paths).some((path) => path.endsWith('/auth/register/request')));
  const protectedEndpoint = Object.entries(document.paths)
    .find(([path]) => path.endsWith('/owner/celebrations'))?.[1];
  assert.ok(protectedEndpoint?.get?.security?.some((requirement) => requirement['session-cookie']));
  assert.deepEqual(document.components.securitySchemes['session-cookie'], {
    type: 'apiKey',
    in: 'cookie',
    name: 'gift_session',
  });

  const productionApp = await createApiApp({ ...environment, nodeEnv: 'production' });
  t.after(() => productionApp.close());
  await productionApp.listen(0, '127.0.0.1');
  const productionResponse = await fetch(`${await productionApp.getUrl()}/api/openapi.json`);
  assert.equal(productionResponse.status, 404);
});
