const assert = require('node:assert/strict');
const test = require('node:test');
const { GuestMessagesController } = require('../dist/guest-messages');
const { listPresentationMessages } = require('../dist/celebration-presentation');
const { prisma } = require('../dist/db');

test('message writes enforce the style allowlist and discard the anonymous display name', async (t) => {
  const controller = new GuestMessagesController();
  const request = { headers: {} };
  await assert.rejects(controller.send('gift', { name: 'نام', text: 'تبریک', color: '__proto__' }, request), { status: 400 });
  await assert.rejects(controller.send('gift', { name: 'نام', text: 'تبریک', font: '__proto__' }, request), { status: 400 });
  let mode = 'CARD';
  let contribution;
  const transaction = prisma.$transaction;
  t.after(() => { prisma.$transaction = transaction; });
  prisma.$transaction = (callback) => callback({
    celebration: { findFirst: async () => ({ id: 'celebration', design: { displayMode: mode }, settings: {
      messageOnlyEnabled: true, guestMessagesEnabled: true, anonymousEnabled: true, privateMessagesEnabled: true,
    } }) },
    contribution: { create: async ({ data }) => { contribution = data; } },
  });
  await controller.send('gift', { name: 'نام پنهان', anonymous: true, text: 'تبریک', color: 'teal', font: 'nazanin' }, request);
  assert.equal(contribution.guestName, null);
  assert.equal(contribution.message.create.visibility, 'PRIVATE_TO_HOST');
  assert.equal(contribution.message.create.color, 'teal');
  assert.equal(contribution.message.create.font, 'nazanin');
  await controller.send('gift', { name: 'امضا', kind: 'SIGNATURE', visibility: 'PUBLIC' }, request);
  assert.equal(contribution.message.create.isSignature, true);
  mode = 'BOARD';
  await assert.rejects(controller.send('gift', { name: 'امضا', kind: 'SIGNATURE' }, request), { status: 404 });
});

test('public presentation excludes private messages and strips anonymous identity', async (t) => {
  const findMany = prisma.contribution.findMany;
  t.after(() => { prisma.contribution.findMany = findMany; });
  prisma.contribution.findMany = async ({ where, select }) => {
    assert.equal(where.message.is.visibility, 'PUBLIC');
    assert.equal(where.message.is.hiddenByHost, false);
    assert.equal(select.guestEmail, undefined);
    assert.equal(select.userId, undefined);
    return [{ id: 'message', anonymous: true, guestName: 'نام پنهان', message: { body: 'تبریک', color: 'ink', font: 'standard', isSignature: false } }];
  };
  assert.deepEqual((await listPresentationMessages({ slug: 'gift' }, 'public')).items, [{
    id: 'message', author: 'ناشناس', body: 'تبریک', color: 'ink', font: 'standard', isSignature: false,
  }]);
});

test('message retries reuse the original contribution and reject a changed payload', async (t) => {
  const transaction = prisma.$transaction;
  t.after(() => { prisma.$transaction = transaction; });
  let writes = 0;
  let claimed = false;
  prisma.$transaction = (callback) => callback({
    celebration: { findFirst: async () => ({ id: 'celebration', settings: {
      messageOnlyEnabled: true, guestMessagesEnabled: true, privateMessagesEnabled: true,
    } }) },
    contribution: {
      createMany: async () => ({ count: claimed ? 0 : (claimed = true, 1) }),
      findFirst: async ({ where }) => where.message.is.body === 'تبریک' ? { id: where.id } : null,
    },
    contributionMessage: { create: async () => { writes++; } },
  });
  const controller = new GuestMessagesController();
  const request = { headers: {} };
  const input = { name: 'مریم', text: 'تبریک', requestId: '4a1393ab-e791-4cb0-a095-cdade660860b' };
  await controller.send('gift', input, request);
  await controller.send('gift', input, request);
  await assert.rejects(controller.send('gift', { ...input, text: 'پیام دیگر' }, request), { status: 409 });
  assert.equal(writes, 1);
});
