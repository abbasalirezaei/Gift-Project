const assert = require('node:assert/strict');
const test = require('node:test');
const { createDatabaseUrl } = require('../dist/database-env');

test('database URL safely encodes reserved password characters', () => {
  const url = new URL(createDatabaseUrl('local:@/secret', '5433'));
  assert.equal(url.username, 'gift_project');
  assert.equal(decodeURIComponent(url.password), 'local:@/secret');
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.port, '5433');
  assert.equal(url.pathname, '/gift_project');
});

test('database URL rejects invalid PostgreSQL ports', () => {
  for (const port of ['0', '65536', '5432;drop', '-1']) {
    assert.throws(() => createDatabaseUrl('secret', port), /GIFT_DB_PORT/);
  }
});
