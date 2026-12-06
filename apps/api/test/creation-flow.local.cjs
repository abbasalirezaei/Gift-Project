// Run after building the API against the local development PostgreSQL database.
const assert = require('node:assert/strict');
const { randomBytes, randomUUID, createHash } = require('node:crypto');
require('../dist/database-env');
const db = require('../dist/db');
const { OwnerCelebrationsController } = require('../dist/owner-celebrations');
const { defaultOptions } = require('../dist/creation-options');

async function main() {
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
  const client = db.prisma;
  const rollback = new Error('successful test rollback');
  try {
    await client.$transaction(async (tx) => {
      db.prisma = new Proxy(tx, { get(target, key) {
        return key === '$transaction' ? callback => callback(tx) : target[key];
      } });
      const api = new OwnerCelebrationsController();
      const token = randomBytes(32).toString('base64url');
      const request = { headers: { cookie: 'gift_session=' + token } };
      const user = await tx.user.create({ data: { displayName: 'آزمون محلی', authSessions: { create: {
        expiresAt: new Date(Date.now() + 60000), tokenHash: createHash('sha256').update(token).digest('hex'),
      } } } });
      await tx.plan.upsert({ where: { slug: 'premium' }, update: { price: 12345n, status: 'ACTIVE', currency: 'IRR' },
        create: { slug: 'premium', name: 'آزمایشی', features: {}, price: 12345n, currency: 'IRR' } });
      process.env.GIFT_ENABLE_TEST_CHECKOUT = '1';
      const quote = (await api.quote(request, 'PREMIUM')).quote;
      assert.equal(quote.testCheckout, true);
      for (const checkout of ['LATER', 'NOW']) {
        const slug = randomUUID();
        await api.create(request, { title: 'جشن', occasion: 'BIRTHDAY', accountId: user.id, requestId: slug,
          displayMode: 'BOARD', options: { ...defaultOptions, plan: 'PREMIUM', financialEnabled: true, goalAmount: '50000' },
          checkout, quotedAmount: quote.amount, quotedCurrency: quote.currency });
        const appearance = { background: 'TAZHIB', upload: null, fit: 'cover', icon: '❀', title: 'جشن',
          recipient: 'نگار', sender: 'دوستان', font: 'serif', color: '#173c32', size: 32, position: 'bottom' };
        await api.saveAppearance(request, slug, { appearance });
        const detail = await api.detail(request, slug);
        assert.equal(detail.displayMode, 'BOARD');
        assert.equal(detail.appearance.sender, 'دوستان');
        const purchase = (await api.checkoutDetail(request, slug)).purchase;
        assert.equal(purchase.status, checkout === 'LATER' ? 'PENDING' : 'ACTIVE');
        assert.equal(purchase.amount, '12345');
        await api.settleCheckout(request, slug);
        assert.equal((await api.checkoutDetail(request, slug)).purchase.status, 'ACTIVE');
      }
      const dashboard = await api.list(request, 'جشن', 'DRAFT', '1');
      assert.equal(dashboard.items.length, 2);
      assert.equal(dashboard.hasMore, false);
      assert.ok(dashboard.items.every(row => row.contributionCount === 0 && row.collected === '0'));
      assert.equal((await api.list(request, '', 'SENT', '1')).items.length, 0);
      assert.equal((await api.list(request, 'missing title', '', '1')).items.length, 0);
      assert.deepEqual(await api.upcoming(request), []);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    db.prisma = client;
    await client.$disconnect();
  }
  console.log('Passed local editor, creation options and immediate/deferred test checkout. Transaction rolled back.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
