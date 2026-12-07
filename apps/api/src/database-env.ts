import { config } from 'dotenv';
import { resolve } from 'node:path';

config({ path: resolve(__dirname, '../../../.env') });

export function createDatabaseUrl(password: string, port = '5433') {
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error('GIFT_DB_PORT must be a TCP port between 1 and 65535');
  }
  const url = new URL('postgresql://gift_project@127.0.0.1/gift_project');
  url.password = password;
  url.port = port;
  return url.href;
}

const password = process.env.GIFT_DB_PASSWORD;
if (!process.env.DATABASE_URL && password) {
  process.env.DATABASE_URL = createDatabaseUrl(password, process.env.GIFT_DB_PORT || '5433');
}

type Environment = NodeJS.ProcessEnv;

function port(env: Environment, name: string, fallback: number) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  if (!/^\d{1,5}$/.test(raw) || Number(raw) < 1 || Number(raw) > 65535) {
    throw new Error(`${name} must be a TCP port between 1 and 65535`);
  }
  return Number(raw);
}

function url(env: Environment, name: string, fallback?: string) {
  const raw = env[name] || fallback;
  if (!raw) throw new Error(`${name} is required`);
  try {
    return new URL(raw).href;
  } catch {
    throw new Error(`${name} must be a valid URL`);
  }
}

function boolean(env: Environment, name: string, fallback: boolean) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  if (raw !== 'true' && raw !== 'false') throw new Error(`${name} must be true or false`);
  return raw === 'true';
}

function uuidList(env: Environment, name: string) {
  const raw = env[name]?.trim();
  if (!raw) return [];
  const values = raw.split(',').map((value) => value.trim().toLowerCase());
  if (values.some((value) => !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(value))) {
    throw new Error(`${name} must contain comma-separated UUIDs`);
  }
  return values;
}

export function validateEnvironment(env: Environment = process.env) {
  const nodeEnv = env.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(nodeEnv)) throw new Error('NODE_ENV must be development, test, or production');
  const databaseUrl = url(env, 'DATABASE_URL');
  if (!['postgres:', 'postgresql:'].includes(new URL(databaseUrl).protocol)) {
    throw new Error('DATABASE_URL must use PostgreSQL');
  }
  port(env, 'GIFT_DB_PORT', 5433);
  const apiPort = port(env, 'API_PORT', 4000);
  const webUrl = new URL(url(env, 'WEB_ORIGIN', 'http://127.0.0.1:3000'));
  if (!['http:', 'https:'].includes(webUrl.protocol)) throw new Error('WEB_ORIGIN must use HTTP or HTTPS');
  const webOrigin = webUrl.origin;
  const redisPort = port(env, 'REDIS_PORT', 6379);
  const smtpPort = port(env, 'SMTP_PORT', 587);
  const smtpSecure = boolean(env, 'SMTP_SECURE', false);
  const s3ForcePathStyle = boolean(env, 'S3_FORCE_PATH_STYLE', true);
  const logLevel = env.LOG_LEVEL ?? 'info';
  if (!['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'].includes(logLevel)) throw new Error('LOG_LEVEL is invalid');
  if (env.AUTH_SECRET !== undefined && env.AUTH_SECRET.trim().length < 32) throw new Error('AUTH_SECRET must contain at least 32 characters');
  if (nodeEnv === 'production' && !env.AUTH_SECRET) throw new Error('AUTH_SECRET is required in production');
  const smtpFields = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM'];
  if (nodeEnv === 'production' || smtpFields.some((name) => env[name] !== undefined)) {
    for (const name of smtpFields) {
      if (!env[name]?.trim()) throw new Error(`${name} is required when SMTP is configured or in production`);
    }
  }
  const s3Values = ['S3_ENDPOINT', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_BUCKET'].map((name) => env[name]);
  if (s3Values.some(Boolean) && !s3Values.every(Boolean)) throw new Error('S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_BUCKET must be configured together');
  if (env.S3_ENDPOINT && !['http:', 'https:'].includes(new URL(url(env, 'S3_ENDPOINT')).protocol)) {
    throw new Error('S3_ENDPOINT must use HTTP or HTTPS');
  }
  if (env.GIFT_ENABLE_TEST_CHECKOUT !== undefined && !['0', '1'].includes(env.GIFT_ENABLE_TEST_CHECKOUT)) {
    throw new Error('GIFT_ENABLE_TEST_CHECKOUT must be 0 or 1');
  }
  for (const name of ['REDIS_HOST', 'S3_REGION', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'GIFT_DB_PASSWORD']) {
    if (env[name] !== undefined && !env[name]?.trim()) throw new Error(`${name} must not be empty`);
  }
  return {
    nodeEnv, databaseUrl, apiPort, webOrigin, redisPort, smtpPort, smtpSecure,
    s3ForcePathStyle, logLevel, adminUserIds: uuidList(env, 'ADMIN_USER_IDS'),
  } as const;
}
