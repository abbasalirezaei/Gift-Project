const assert = require('node:assert/strict');
const test = require('node:test');
const { hasImageSignature, readUploadInput, MediaController } = require('../dist/media');
const auth = require('../dist/auth');
const db = require('../dist/db');

const requestId = 'c333fb62-3493-4605-aeca-f887fb8cea34';
const valid = { requestId, contentType: 'image/png', sizeBytes: 32, checksumSha256: 'a'.repeat(64) };

test('upload requests accept only bounded images and a SHA-256 digest', () => {
  assert.equal(readUploadInput(valid).sizeBytes, 32n);
  for (const invalid of [{ contentType: 'image/svg+xml' }, { sizeBytes: 5 * 1024 * 1024 + 1 }, { checksumSha256: 'abc' }]) {
    assert.throws(() => readUploadInput({ ...valid, ...invalid }), { status: 400 });
  }
  assert.equal(hasImageSignature(Buffer.from('89504e470d0a1a0a', 'hex'), 'image/png'), true);
  assert.equal(hasImageSignature(Buffer.from('<html>'), 'image/png'), false);
});

test('media reads and deletion are scoped to the signed-in owner', async (t) => {
  t.mock.method(auth, 'requireUser', async () => ({ id: 'owner' }));
  const original = db.prisma;
  t.after(() => { db.prisma = original; });
  db.prisma = { mediaAsset: { findFirst: async ({ where }) => {
    assert.deepEqual(where, { id: requestId, ownerId: 'owner', storageProvider: 'S3', deletedAt: null });
    return null;
  } } };
  const controller = new MediaController();
  await assert.rejects(controller.get({ headers: {} }, requestId), { status: 404 });
  await assert.rejects(controller.delete({ headers: {} }, requestId), { status: 404 });
});
