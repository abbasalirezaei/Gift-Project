const assert = require('node:assert/strict');
const test = require('node:test');
const { Prisma } = require('@prisma/client');
const auth = require('../dist/auth');
const { OwnerCelebrationsController } = require('../dist/owner-celebrations');
const db = require('../dist/db');

const controller = new OwnerCelebrationsController();
const request = { headers: {} };
const accountId = '1d4a2899-83eb-45bc-bb30-de3ebfbcd4ce';
const input = {
  accountId, requestId: '9ade26ee-14dd-4121-83d2-81462cfef6b3',
  title: 'تولدت مبارک', occasion: 'BIRTHDAY', cardTheme: 'HAFT_RANG', visibility: 'UNLISTED',
};

function stubCelebration(t, methods) {
  const original = db.prisma;
  db.prisma = { celebration: methods };
  t.after(() => { db.prisma = original; });
}

test('wizard saves a draft and remembers the selected access for publishing', async (t) => {
  t.mock.method(auth, 'requireUser', async () => ({ id: accountId }));
  stubCelebration(t, { create: async ({ data }) => {
    assert.equal(data.slug, input.requestId);
    assert.equal(data.status, 'DRAFT');
    assert.equal(data.visibility, 'UNLISTED');
    assert.equal(data.cardTheme, 'HAFT_RANG');
    assert.deepEqual(data.members.create, { userId: accountId, role: 'OWNER' });
    return { slug: data.slug };
  } });
  assert.deepEqual(await controller.create(request, input), { slug: input.requestId });
});

test('wizard refuses to save under a different account or with invalid options', async (t) => {
  t.mock.method(auth, 'requireUser', async () => ({ id: accountId }));
  const create = t.mock.fn();
  stubCelebration(t, { create });
  await assert.rejects(controller.create(request, { ...input, accountId: 'different-account' }), { status: 403 });
  await assert.rejects(controller.create(request, { ...input, visibility: 'UNKNOWN' }), { status: 400 });
  await assert.rejects(controller.create(request, { ...input, displayMode: 'UNKNOWN' }), { status: 400 });
  await assert.rejects(controller.create(request, { ...input, requestId: 'invalid' }), { status: 400 });
  assert.equal(create.mock.callCount(), 0);
});

test('wizard persists a board choice and verifies it on retry', async (t) => {
  t.mock.method(auth, 'requireUser', async () => ({ id: accountId }));
  const saved = {
    slug: input.requestId, title: input.title, description: null, beneficiary: null, status: 'DRAFT',
    occasion: input.occasion, cardTheme: input.cardTheme, visibility: input.visibility,
  };
  let created = false;
  stubCelebration(t, {
    create: async ({ data }) => {
      if (created) throw new Prisma.PrismaClientKnownRequestError('Duplicate', { code: 'P2002', clientVersion: Prisma.prismaVersion.client });
      assert.deepEqual(data.design.create, { displayMode: 'BOARD', design: {} });
      created = true;
      return saved;
    },
    findFirst: async ({ select }) => {
      assert.deepEqual(select.design, { select: { displayMode: true } });
      return { ...saved, design: { displayMode: 'BOARD' } };
    },
  });
  const board = { ...input, displayMode: 'BOARD' };
  assert.deepEqual(await controller.create(request, board), saved);
  assert.deepEqual(await controller.create(request, board), saved);
  await assert.rejects(controller.create(request, input), { status: 409 });
});

test('wizard retries return the same draft and detect conflicting content', async (t) => {
  t.mock.method(auth, 'requireUser', async () => ({ id: accountId }));
  const saved = {
    slug: input.requestId, title: input.title, description: null, beneficiary: null, status: 'DRAFT',
    occasion: input.occasion, cardTheme: input.cardTheme, visibility: input.visibility,
  };
  stubCelebration(t, {
    create: async () => {
      throw new Prisma.PrismaClientKnownRequestError('Duplicate', { code: 'P2002', clientVersion: Prisma.prismaVersion.client });
    },
    findFirst: async ({ where }) => {
      assert.deepEqual(where, { slug: input.requestId, members: { some: { userId: accountId, role: 'OWNER' } } });
      return saved;
    },
  });
  assert.deepEqual(await controller.create(request, input), saved);
  await assert.rejects(controller.create(request, { ...input, title: 'عنوان دیگر' }), { status: 409 });
});
