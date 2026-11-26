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
