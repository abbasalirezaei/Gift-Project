const assert = require('node:assert/strict');
const test = require('node:test');
const auth = require('../dist/auth');
const db = require('../dist/db');
const { readAppearance } = require('../dist/appearance');
const { OwnerCelebrationsController } = require('../dist/owner-celebrations');
const { withDisplayMode } = require('../dist/celebration-presentation');

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2QAAAAASUVORK5CYII=';
const design = {
  background: 'TAZHIB', upload: png, fit: 'contain', icon: '❀', title: 'تولدت مبارک',
  recipient: 'نگار', sender: 'همکاران', font: 'serif', color: '#173c32', size: 32, position: 'bottom',
};

test('appearance validates and bounds image and text customization', () => {
  assert.deepEqual(readAppearance(design), design);
  for (const pattern of ['none', 'dots', 'lines']) assert.equal(readAppearance({ ...design, pattern }).pattern, pattern);
  for (const change of [
    { upload: 'data:image/svg+xml;base64,PHN2Zz4=' }, { upload: 'data:image/png;base64,AAAA' },
    { upload: `data:image/png;base64,${'A'.repeat(88_000)}` }, { color: 'red' }, { size: 49 },
    { icon: '<svg>' }, { title: 'س'.repeat(121) }, { position: 'left' }, { pattern: 'unknown' },
  ]) {
    assert.throws(() => readAppearance({ ...design, ...change }), { status: 400 });
  }
});

test('saving an appearance checks ownership and keeps existing mode and design data', async (t) => {
  t.mock.method(auth, 'requireUser', async () => ({ id: 'owner-one' }));
  const original = db.prisma;
  t.after(() => { db.prisma = original; });
  let found = true;
  let written;
  const tx = {
    celebration: { findFirst: async ({ where }) => {
      assert.deepEqual(where, { slug: 'test-board', status: { notIn: ['CLOSED', 'SUSPENDED'] },
        members: { some: { userId: 'owner-one', role: { in: ['OWNER', 'CO_ADMIN'] } } } });
      return found ? { id: 'row-id', design: { design: { retained: true } } } : null;
    } },
    celebrationDesign: { upsert: async (input) => { written = input; } },
  };
  db.prisma = { $transaction: async (run) => run(tx) };
  const controller = new OwnerCelebrationsController();
  assert.deepEqual(await controller.saveAppearance({ headers: {} }, 'test-board', { appearance: design }), { ok: true });
  assert.deepEqual(written.update, { design: { retained: true, appearance: design } });
  assert.deepEqual(withDisplayMode({ design: { displayMode: 'BOARD', ...written.update } }),
    { displayMode: 'BOARD', appearance: design });
  found = false;
  written = undefined;
  await assert.rejects(controller.saveAppearance({ headers: {} }, 'test-board', { appearance: design }), { status: 404 });
  assert.equal(written, undefined);
});
