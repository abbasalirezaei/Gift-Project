const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const test = require('node:test');
const { InvitationsController } = require('../dist/invitations');
const { prisma } = require('../dist/db');

test('invitation inspection queries by hash and returns only the expiration', async (t) => {
  const token = 'a'.repeat(43);
  const expiresAt = new Date(Date.now() + 60_000);
  let queries = 0;
  const findFirst = prisma.invitation.findFirst;
  t.after(() => { prisma.invitation.findFirst = findFirst; });
  prisma.invitation.findFirst = async ({ where, select }) => {
    queries++;
    assert.equal(where.tokenHash, createHash('sha256').update(token).digest('hex'));
    assert.equal(where.revokedAt, null);
    assert.equal(where.acceptedAt, null);
    assert.ok(where.expiresAt.gt instanceof Date);
    assert.deepEqual(select, { expiresAt: true });
    return { expiresAt };
  };
  const controller = new InvitationsController();
  await assert.rejects(controller.inspect({ token: 'invalid' }), { status: 404 });
  assert.equal(queries, 0);
  assert.deepEqual(await controller.inspect({ token }), { expiresAt });
});
