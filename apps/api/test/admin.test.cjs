const assert = require('node:assert/strict');
const test = require('node:test');
const auth = require('../dist/auth');
const { AdminController } = require('../dist/admin');
const { AdminTemplatesController, TemplatesController } = require('../dist/templates');
const { prisma } = require('../dist/db');

const userId = '1d4a2899-83eb-45bc-bb30-de3ebfbcd4ce';
const reportId = '51e20a29-92d0-4837-a0d4-1c9fb6d571db';
const request = { headers: {} };
const controller = new AdminController();

test('personal library restricts both reads to the signed-in owner and private drafts', async (t) => {
  const { PersonalTemplatesController } = require('../dist/templates');
  const library = new PersonalTemplatesController();
  await assert.rejects(library.list(request), { status: 401 });
  t.mock.method(auth, 'requireUser', async () => ({ id: userId }));
  const scope = { ownerId: userId, slug: { startsWith: 'personal-template-' }, status: 'DRAFT' };
  const { findMany, findFirst } = prisma.cardTemplate;
  t.after(() => Object.assign(prisma.cardTemplate, { findMany, findFirst }));
  prisma.cardTemplate.findMany = async ({ where }) => {
    assert.deepEqual(where, scope);
    return [];
  };
  prisma.cardTemplate.findFirst = async ({ where }) => {
    assert.deepEqual(where, { ...scope, id: reportId });
    return null;
  };
  assert.deepEqual(await library.list(request), []);
  await assert.rejects(library.detail(request, reportId), { status: 404 });
});

function allow(testContext, userIds) {
  const previous = process.env.ADMIN_USER_IDS;
  testContext.after(() => {
    if (previous === undefined) delete process.env.ADMIN_USER_IDS;
    else process.env.ADMIN_USER_IDS = previous;
  });
  process.env.ADMIN_USER_IDS = userIds;
  testContext.mock.method(auth, 'requireUser', async () => ({ id: userId }));
}

function useTransaction(testContext, tx) {
  const original = prisma.$transaction;
  prisma.$transaction = run => run(tx);
  testContext.after(() => { prisma.$transaction = original; });
}

test('guest has no admin session', async () => {
  await assert.rejects(controller.access(request), { status: 401 });
});

test('each admin operation rejects ordinary sessions with empty allowlist', async (t) => {
  allow(t, '');
  for (const run of [
    () => controller.access(request), () => controller.users(request), () => controller.reports(request),
    () => controller.renameUser(request, '1', userId, {}), () => controller.reviewReport(request, '1', reportId, {}),
    () => controller.setUserStatus(request, '1', reportId, {}), () => controller.celebrations(request),
    () => controller.setCelebrationStatus(request, '1', reportId, {}), () => controller.transactions(request),
    () => controller.plans(request), () => controller.changePlanPrice(request, '1', reportId, {}),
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
    moderationReport: { updateMany: async ({ where, data }) => {
      assert.deepEqual(where, { id: reportId, status: 'PENDING' });
      assert.equal(data.reviewerId, userId);
      assert.equal(data.resolutionNote, 'Reviewed');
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
  const update = () => controller.reviewReport(request, '1', reportId, { previous: 'PENDING', status: 'RESOLVED', resolutionNote: ' Reviewed ' });
  assert.equal((await update()).ok, true);
  matches = 0;
  await assert.rejects(update(), { status: 409 });
  assert.equal(audits, 1);
});

test('blocking revokes sessions, reactivation preserves revocation, and stale controls are rejected', async (t) => {
  allow(t, userId);
  let blockedAt = null;
  const actions = [];
  let revocations = 0;
  useTransaction(t, {
    user: { updateMany: async ({ where, data }) => {
      if (String(where.blockedAt) !== String(blockedAt)) return { count: 0 };
      blockedAt = data.blockedAt;
      return { count: 1 };
    } },
    authSession: { deleteMany: async ({ where }) => { assert.equal(where.userId, reportId); revocations++; } },
    adminAuditLog: { create: async ({ data }) => actions.push(data.action) },
  });
  await assert.rejects(controller.setUserStatus(request, '1', userId, { blocked: true, previous: null }), { status: 403 });
  await controller.setUserStatus(request, '1', reportId, { blocked: true, previous: null });
  await assert.rejects(controller.setUserStatus(request, '1', reportId, { blocked: true, previous: null }), { status: 409 });
  await controller.setUserStatus(request, '1', reportId, { blocked: false, previous: blockedAt.toISOString() });
  assert.equal(blockedAt, null);
  assert.equal(revocations, 1);
  assert.deepEqual(actions, ['USER_BLOCKED', 'USER_REACTIVATED']);
});

test('celebration suspension remembers the original lifecycle state and rejects stale restoration', async (t) => {
  allow(t, userId);
  let record = { status: 'PAUSED', suspendedAt: null, suspendedFrom: null, expiresAt: null };
  const actions = [];
  useTransaction(t, {
    celebration: {
      findFirst: async ({ where }) => where.status === record.status ? record : null,
      updateMany: async ({ data }) => { record = { ...record, ...data }; return { count: 1 }; },
    },
    adminAuditLog: { create: async ({ data }) => actions.push(data.action) },
  });
  await controller.setCelebrationStatus(request, '1', reportId, { previous: 'PAUSED' });
  assert.equal(record.status, 'SUSPENDED');
  await assert.rejects(controller.setCelebrationStatus(request, '1', reportId, { previous: 'SUSPENDED' }), { status: 409 });
  await controller.setCelebrationStatus(request, '1', reportId, { previous: 'SUSPENDED', suspendedAt: record.suspendedAt.toISOString() });
  assert.equal(record.status, 'PAUSED');
  assert.equal(record.suspendedFrom, null);
  assert.deepEqual(actions, ['CELEBRATION_SUSPENDED', 'CELEBRATION_RESTORED']);
});

test('pricing changes use optimistic concurrency and only update the premium plan', async (t) => {
  allow(t, userId);
  const version = '2026-12-08T00:00:00.000Z';
  const audits = [];
  useTransaction(t, {
    plan: {
      findUnique: async ({ where }) => {
        assert.deepEqual(where, { id: reportId, slug: 'premium' });
        return { price: 100n, currency: 'IRR', updatedAt: new Date(version) };
      },
      updateMany: async ({ data }) => { assert.deepEqual(data, { price: 200n, currency: 'IRR' }); return { count: 1 }; },
    },
    adminAuditLog: { create: async ({ data }) => audits.push(data.metadata) },
  });
  await assert.rejects(controller.changePlanPrice(request, '1', reportId, { version, price: '-1', currency: 'IRR' }), { status: 400 });
  await controller.changePlanPrice(request, '1', reportId, { version, price: '200', currency: 'IRR' });
  assert.deepEqual(audits, [{ previousPrice: '100', previousCurrency: 'IRR', price: '200', currency: 'IRR' }]);
});

test('template status changes require admin authorization and audit the versioned write', async (t) => {
  const templates = new AdminTemplatesController();
  const version = '2026-11-27T00:00:00.000Z';
  await assert.rejects(templates.list(request), { status: 401 });
  allow(t, userId);
  await assert.rejects(templates.status(request, '', reportId, { status: 'ARCHIVED', version }), { status: 403 });
  const update = t.mock.fn(async ({ where, data }) => {
    assert.deepEqual(where, { id: reportId, NOT: { slug: { startsWith: 'personal-template-' } }, updatedAt: new Date(version), status: { not: 'ARCHIVED' } });
    return { id: reportId, slug: 'illustrated', status: data.status };
  });
  const audit = t.mock.fn(async ({ data }) => {
    assert.equal(data.actorId, userId);
    assert.equal(data.action, 'TEMPLATE_STATUS_CHANGED');
    assert.equal(data.targetId, reportId);
  });
  const transaction = prisma.$transaction;
  prisma.$transaction = (operation) => operation({ cardTemplate: { update }, adminAuditLog: { create: audit } });
  t.after(() => { prisma.$transaction = transaction; });
  await assert.rejects(templates.status(request, '1', reportId, { status: 'ARCHIVED', version: 'invalid' }), { status: 400 });
  assert.equal((await templates.status(request, '1', reportId, { status: 'ARCHIVED', version })).status, 'ARCHIVED');
  assert.equal(update.mock.callCount(), 1);
  assert.equal(audit.mock.callCount(), 1);
});

test('public template detail scopes reads to published templates', async (t) => {
  const original = prisma.cardTemplate.findFirst;
  t.after(() => { prisma.cardTemplate.findFirst = original; });
  prisma.cardTemplate.findFirst = async ({ where }) => {
    assert.equal(where.slug, 'archived');
    assert.equal(where.status, 'PUBLISHED');
    return null;
  };
  await assert.rejects(new TemplatesController().detail('archived'), { status: 404 });
});

test('public template listing uses the Persian category and validates filters', async (t) => {
  const original = prisma.cardTemplate.findMany;
  t.after(() => { prisma.cardTemplate.findMany = original; });
  let calls = 0;
  prisma.cardTemplate.findMany = async ({ where, take }) => {
    calls++;
    assert.equal(where.status, 'PUBLISHED');
    assert.deepEqual(where.occasionCategory, { locale: 'fa-IR', slug: 'birthday-friends', isActive: true });
    assert.equal(where.kind, 'BOARD');
    assert.equal(where.access, 'FREE');
    assert.equal(take, 48);
    return [];
  };
  const templates = new TemplatesController();
  assert.deepEqual(await templates.list('BOARD', 'birthday-friends', 'FREE'), []);
  for (const run of [
    () => templates.list('OTHER'),
    () => templates.list('CARD', 'Birthday'),
    () => templates.list('CARD', 'birthday', 'UNKNOWN'),
    () => templates.list('CARD', 'birthday', 'FREE', 'x'.repeat(101)),
  ]) await assert.rejects(run(), { status: 400 });
  assert.equal(calls, 1);
});
