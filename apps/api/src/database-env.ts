import { config } from 'dotenv';
import { resolve } from 'node:path';

config({ path: resolve(__dirname, '../../../.env') });

const password = process.env.GIFT_DB_PASSWORD;
if (!process.env.DATABASE_URL && password) {
  const port = process.env.GIFT_DB_PORT || '5433';
  const url = new URL('postgresql://gift_project@127.0.0.1:5433/gift_project');
  url.password = encodeURIComponent(password);
  url.port = port;
  process.env.DATABASE_URL = url.href;
}
