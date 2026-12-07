const assert = require('node:assert/strict');
const test = require('node:test');
const { validateEnvironment } = require('../dist/database-env');

const base = { NODE_ENV: 'test', DATABASE_URL: 'postgresql://gift:secret@127.0.0.1:5432/gift' };

test('environment validation applies safe local defaults', () => {
  const value = validateEnvironment(base);
  assert.equal(value.apiPort, 4000);
  assert.equal(value.redisPort, 6379);
  assert.equal(value.webOrigin, 'http://127.0.0.1:3000');
});

test('environment validation rejects malformed values', () => {
  assert.throws(() => validateEnvironment({ ...base, API_PORT: '70000' }), /API_PORT/);
  assert.throws(() => validateEnvironment({ ...base, WEB_ORIGIN: 'not a URL' }), /WEB_ORIGIN/);
  assert.throws(() => validateEnvironment({ ...base, WEB_ORIGIN: 'file:///local' }), /WEB_ORIGIN/);
  assert.throws(() => validateEnvironment({ ...base, DATABASE_URL: 'https://example.test' }), /DATABASE_URL/);
  assert.throws(() => validateEnvironment({ ...base, GIFT_ENABLE_TEST_CHECKOUT: 'true' }), /GIFT_ENABLE_TEST_CHECKOUT/);
  assert.throws(() => validateEnvironment({ ...base, SMTP_SECURE: 'yes' }), /SMTP_SECURE/);
  assert.throws(() => validateEnvironment({ ...base, ADMIN_USER_IDS: 'not-a-uuid' }), /ADMIN_USER_IDS/);
});

test('production requires authentication and email configuration', () => {
  assert.throws(() => validateEnvironment({ ...base, NODE_ENV: 'production' }), /AUTH_SECRET/);
  assert.throws(() => validateEnvironment({ ...base, NODE_ENV: 'production', AUTH_SECRET: 'a'.repeat(32) }), /SMTP_HOST/);
  assert.throws(() => validateEnvironment({ ...base, SMTP_HOST: 'localhost' }), /SMTP_USER/);
});

test('S3 settings must be supplied as one group', () => {
  assert.throws(() => validateEnvironment({ ...base, S3_ENDPOINT: 'http://127.0.0.1:9000' }), /configured together/);
});
