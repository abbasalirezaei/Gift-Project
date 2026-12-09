const assert = require('node:assert/strict');
const { randomBytes, createHash, randomUUID } = require('node:crypto');
require('../dist/database-env');
const db = require('../dist/db');
const { PersonalTemplatesController, TemplatesController } = require('../dist/templates');
const { OwnerCelebrationsController } = require('../dist/owner-celebrations');

async function run() {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname));
  const client = db.prisma;
  const rollback = new Error('rollback test fixtures');
  try {
    await client.$transaction(async tx => {
      db.prisma = new Proxy(tx, { get(target, key) {
        if (key !== '$transaction') return target[key];
        return async fn => {
          await tx.$executeRaw`SAVEPOINT controller_transaction`;
          try {
            return await fn(tx);
          } catch (error) {
            await tx.$executeRaw`ROLLBACK TO SAVEPOINT controller_transaction`;
            throw error;
          } finally {
            await tx.$executeRaw`RELEASE SAVEPOINT controller_transaction`;
          }
        };
      } });
      async function account() {
        const token = randomBytes(32).toString('base64url');
        const user = await tx.user.create({ data: { displayName: 'آزمون', authSessions: { create: {
          tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 60000),
        } } } });
        return { id: user.id, request: { headers: { cookie: 'gift_session=' + token } } };
      }
      const a = await account(), b = await account();
      const library = new PersonalTemplatesController(), celebrations = new OwnerCelebrationsController();
      const appearance = { background: 'HELLO_BABY', pattern: 'dots', upload: null, fit: 'cover', icon: '',
        title: 'آوا جان', recipient: 'آوا', sender: 'همهٔ ما', dedication: 'چه خوب که اومدی', font: 'sans',
        color: '#324536', size: 32, position: 'bottom' };
      async function celebration(mode) {
        const slug = randomUUID();
        await celebrations.create(a.request, { accountId: a.id, requestId: slug, title: 'آزمون',
          occasion: 'OTHER', visibility: 'PRIVATE', cardTheme: 'HELLO_BABY', displayMode: mode });
        return slug;
      }
      const first = await celebration('CARD'), second = await celebration('BOARD');
      await celebrations.saveAppearance(a.request, first, { appearance });
      const source = await celebrations.detail(a.request, first);
      const saved = await library.create(a.request, { name: 'قالب من', appearance: source.appearance, kind: 'CARD' });
      assert.deepEqual(await library.list(a.request), [saved]);
      assert.deepEqual(await library.list(b.request), []);
      await assert.rejects(library.detail(b.request, saved.id), { status: 404 });
      const row = await tx.cardTemplate.findUniqueOrThrow({ where: { id: saved.id } });
      await assert.rejects(new TemplatesController().detail(row.slug), { status: 404 });
      await celebrations.saveAppearance(a.request, second, { appearance: await library.detail(a.request, saved.id) });
      const restored = await celebrations.detail(a.request, second);
      assert.deepEqual(restored.appearance, appearance);
      assert.equal(restored.displayMode, 'BOARD');
      const template = randomUUID();
      await tx.cardTemplate.create({ data: { slug: template, name: 'آزمایشی', occasion: 'OTHER', kind: 'BOARD',
        status: 'PUBLISHED', access: 'PREMIUM', design: { cardTheme: 'HAFT_RANG' } } });
      const apply = () => celebrations.applyTemplate(a.request, second, { template });
      assert.equal((await celebrations.listTemplates(a.request, second)).premium, false);
      assert.ok((await celebrations.listTemplates(a.request, second)).items.some(item => item.slug === template));
      assert.ok(!(await celebrations.listTemplates(a.request, first)).items.some(item => item.slug === template));
      await assert.rejects(celebrations.listTemplates(b.request, second), { status: 404 });
      await assert.rejects(apply(), { status: 403 });
      const plan = await tx.plan.upsert({ where: { slug: 'premium' }, update: {},
        create: { slug: 'premium', name: 'آزمایشی', features: {}, price: 100n, currency: 'IRR' } });
      const purchase = await tx.planPurchase.create({ data: { planId: plan.id, userId: a.id, idempotencyKey: 'celebration:' + second,
        status: 'ACTIVE', amount: 100n, currency: 'IRR', expiresAt: new Date(Date.now() - 1000) } });
      await assert.rejects(apply(), { status: 403 });
      await tx.planPurchase.update({ where: { id: purchase.id }, data: { expiresAt: null } });
      assert.equal((await celebrations.listTemplates(a.request, second)).premium, true);
      await assert.rejects(celebrations.applyTemplate(b.request, second, { template }), { status: 404 });
      await apply();
      const premium = await celebrations.detail(a.request, second);
      assert.equal(premium.cardTheme, 'HAFT_RANG');
      assert.deepEqual(premium.appearance, { ...appearance, background: 'HAFT_RANG' });
      await apply();
      assert.equal((await tx.cardTemplate.findUniqueOrThrow({ where: { slug: template } })).usageCount, 1);
      const freeSlug = randomUUID();
      const publishedAt = new Date();
      await tx.cardTemplate.create({ data: { slug: freeSlug, name: 'قالب رایگان', occasion: 'OTHER', kind: 'CARD',
        status: 'PUBLISHED', access: 'FREE', publishedAt, design: { cardTheme: 'TAZHIB' } } });
      const input = { accountId: a.id, requestId: randomUUID(), title: 'آزمون گالری',
        occasion: 'OTHER', cardTheme: 'TAZHIB', templateSlug: freeSlug };
      assert.deepEqual(await celebrations.create(a.request, input), await celebrations.create(a.request, input));
      const publicTemplate = await new TemplatesController().detail(freeSlug);
      assert.equal(publicTemplate.usageCount, 1);
      assert.deepEqual(publicTemplate.publishedAt, publishedAt);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    db.prisma = client;
    await client.$disconnect();
  }
  console.log('Passed two-account private template reuse and persisted board readback.');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
