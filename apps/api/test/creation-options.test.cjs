const test = require('node:test');
const assert = require('node:assert/strict');
const { validOptions, defaultOptions } = require('../dist/creation-options');
const db = require('../dist/db');
const { giftSummary } = require('../dist/gift-summary');
const { GuestMessagesController } = require('../dist/guest-messages');

test('goal requires an enabled collection, positive bounded integer and supported currency', () => {
  assert.equal(validOptions(defaultOptions), true);
  assert.equal(validOptions({ ...defaultOptions, goalAmount: '25' }), false);
  for (const goalAmount of ['0', '-2', '3.5', '9'.repeat(19)]) {
    assert.equal(validOptions({ ...defaultOptions, financialEnabled: true, goalAmount }), false);
  }
  assert.equal(validOptions({ ...defaultOptions, currency: 'bogus' }), false);
  assert.equal(validOptions({ ...defaultOptions, financialEnabled: true, currency: 'EUR', goalAmount: '1500' }), true);
});

test('hidden total and individual amounts are never queried for public views', async () => {
  const summary = await giftSummary({ slug: 'sample' }, { financialEnabled: true, showAmounts: false, showTotal: false }, 'IRR', 100n);
  assert.deepEqual(summary, { currency: 'IRR', goal: '100', total: null, recent: [] });
});

test('guest posting honours private and anonymous flags independently from financial eligibility', async (t) => {
  const settings = { messageOnlyEnabled: true, guestMessagesEnabled: true, guestContributionsEnabled: false,
    requireAccount: false, anonymousEnabled: false, privateMessagesEnabled: false };
  const original = db.prisma;
  let message;
  db.prisma = { $transaction: async f => f({
    celebration: { findFirst: async () => ({ id: 'some-id', settings }) },
    contribution: { create: async ({ data }) => { message = data; } },
  }) };
  t.after(() => { db.prisma = original; });
  const controller = new GuestMessagesController();
  const input = { name: 'مریم', text: 'تبریک!', visibility: 'PUBLIC' };
  await assert.rejects(controller.send('slug', { ...input, visibility: 'PRIVATE_TO_HOST' }), { status: 400 });
  await assert.rejects(controller.send('slug', { ...input, anonymous: true }), { status: 400 });
  await controller.send('slug', input);
  assert.equal(message.message.create.visibility, 'PUBLIC');
  assert.equal(message.guestName, input.name);
  settings.anonymousEnabled = true;
  await controller.send('slug', { ...input, anonymous: true });
  assert.equal(message.guestName, null);
});
