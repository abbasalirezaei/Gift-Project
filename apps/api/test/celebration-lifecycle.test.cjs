const assert = require('node:assert/strict');
const test = require('node:test');
const { CelebrationTeamController } = require('../dist/celebration-team');
const { publicCelebrationScope } = require('../dist/celebration-presentation');
const auth = require('../dist/auth');
const db = require('../dist/db');

test('only the owner can pause or resume and retries leave the same state', async (t) => {
  const original = db.prisma;
  t.after(() => { db.prisma = original; });
  let actor = 'outsider';
  let status = 'ACTIVE';
  let updates = 0;
  t.mock.method(auth, 'requireUser', async () => ({ id: actor }));
  const ownerMatches = where => where.slug === 'sample' && where.members.some.userId === 'owner' && where.members.some.role === 'OWNER';
  db.prisma = { celebration: {
    updateMany: async ({ where, data }) => {
      if (!ownerMatches(where) || where.status !== status) return { count: 0 };
      status = data.status;
      updates++;
      return { count: 1 };
    },
    findFirst: async ({ where }) => ownerMatches(where) ? { status } : null,
  } };
  const controller = new CelebrationTeamController();
  const request = { headers: {} };
  await assert.rejects(controller.pause(request, 'sample'), { status: 404 });
  actor = 'owner';
  assert.deepEqual(await controller.pause(request, 'sample'), { status: 'PAUSED' });
  assert.notEqual(publicCelebrationScope('sample').status, status);
  assert.deepEqual(await controller.pause(request, 'sample'), { status: 'PAUSED' });
  assert.equal(updates, 1);
  assert.deepEqual(await controller.resume(request, 'sample'), { status: 'ACTIVE' });
  status = 'CLOSED';
  await assert.rejects(controller.resume(request, 'sample'), { status: 409 });
});
