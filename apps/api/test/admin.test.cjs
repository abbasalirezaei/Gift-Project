const assert = require('node:assert/strict');
const test = require('node:test');
const auth = require('../dist/auth');
const { AdminController } = require('../dist/admin');
const { prisma } = require('../dist/db');

const userId = '1d4a2899-83eb-45bc-bb30-de3ebfbcd4ce';
const reportId = '51e20a29-92d0-4837-a0d4-1c9fb6d571db';
const request = { headers: {} };
const controller = new AdminController();

function allow(testContext, userIds) {
  const previous = process.env.ADMIN_USER_IDS;
  testContext.after(() => {
    if (previous === undefined) delete process.env.ADMIN_USER_IDS;
    else process.env.ADMIN_USER_IDS = previous;
  });
  process.env.ADMIN_USER_IDS = userIds;
  testContext.mock.method(auth, 'requireUser', async () => ({ id: userId }));
}

test('guest has no admin session', async () => {
  await assert.rejects(controller.access(request), { status: 401 });
});

test('each admin operation rejects ordinary sessions with empty allowlist', async (t) => {
  allow(t, '');
  for (const run of [
    () => controller.access(request), () => controller.users(request), () => controller.reports(request),
    () => controller.renameUser(request, '1', userId, {}), () => controller.reviewReport(request, '1', reportId, {}),
  ]) await assert.rejects(run(), { status: 403 });
});

test('admin marker, page index and new report status are validated', async (t) => {
  allow(t, userId);
  assert.equal((await controller.access(request)).allowed, true);
  await assert.rejects(controller.users(request, '-1'), { status: 400 });
  await assert.rejects(controller.reviewReport(request, '', reportId, {}), { status: 403 });
  await assert.rejects(controller.reviewReport(request, '1', reportId, { status: 'BAD' }), { status: 400 });
});

test('report update is audited, stale updates are rejected', async (t) => {
  allow(t, userId);
  let matches = 1;
  let audits = 0;
  const tx = {
    moderationReport: { updateMany: async ({ where }) => {
      assert.deepEqual(where, { id: reportId, status: 'PENDING' });
      return { count: matches };
    } },
    adminAuditLog: { create: async ({ data }) => {
      assert.equal(data.actorId, userId);
      assert.deepEqual(data.metadata, { previous: 'PENDING', status: 'RESOLVED' });
      audits++;
    } },
  };
  const originalTransaction = prisma.$transaction;
  prisma.$transaction = (operation) => operation(tx);
  t.after(() => { prisma.$transaction = originalTransaction; });
  const update = () => controller.reviewReport(request, '1', reportId, { previous: 'PENDING', status: 'RESOLVED' });
  assert.equal((await update()).ok, true);
  matches = 0;
  await assert.rejects(update(), { status: 409 });
  assert.equal(audits, 1);
});
