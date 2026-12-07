const assert = require('node:assert/strict');
const test = require('node:test');
const auth = require('../dist/auth');
const db = require('../dist/db');
const { ReportsController } = require('../dist/reports');

test('reports only target public visible messages and bind the reporter to the session', async (t) => {
  const reporterId = 'c92c1923-d9c8-48ef-a650-b3267c80935a';
  const contributionId = 'a4d64c7b-72e0-477b-9ba7-04db433f7cd9';
  const requestId = 'd07571a8-b913-4f3f-b809-4d900272c305';
  const messageId = 'c45111ed-4e8c-4368-b37a-44adae5da98c';
  t.mock.method(auth, 'requireUser', async () => ({ id: reporterId }));
  const original = db.prisma;
  t.after(() => { db.prisma = original; });
  let visible = false;
  let writes = 0;
  db.prisma = { $transaction: async callback => callback({
    contributionMessage: { findFirst: async ({ where }) => {
      assert.equal(where.contributionId, contributionId);
      assert.equal(where.visibility, 'PUBLIC');
      assert.equal(where.hiddenByHost, false);
      assert.equal(where.moderationStatus, 'VISIBLE');
      assert.equal(where.contribution.celebration.status, 'ACTIVE');
      assert.equal(where.contribution.celebration.slug, 'sample');
      return visible ? { id: messageId } : null;
    } },
    moderationReport: { createMany: async ({ data }) => {
      writes++;
      assert.deepEqual(data, [{ id: requestId, reporterId, messageId, type: 'SPAM', details: null }]);
      return { count: 1 };
    } },
  }) };
  const controller = new ReportsController();
  const input = { slug: 'sample', contributionId, requestId, type: 'SPAM', reporterId: 'provided-by-client' };
  await assert.rejects(controller.submit({ headers: {} }, input), { status: 404 });
  assert.equal(writes, 0);
  visible = true;
  assert.deepEqual(await controller.submit({ headers: {} }, input), { ok: true });
  assert.equal(writes, 1);
});
