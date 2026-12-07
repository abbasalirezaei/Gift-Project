const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { editCardDocument, initialCardDocument, readCardDocument } = require('../dist/card-document');

test('card page operations retain stable IDs and enforce an exact page order', () => {
  const first = randomUUID();
  const second = randomUUID();
  const copy = randomUUID();
  let document = initialCardDocument(first);
  const page = { id: second, background: '#ffffff', layers: [] };
  document = editCardDocument(document, { action: 'add', page });
  document = editCardDocument(document, { action: 'duplicate', pageId: second, newPageId: copy });
  document = editCardDocument(document, { action: 'reorder', order: [copy, first, second] });
  assert.deepEqual(document.pages.map(item => item.id), [copy, first, second]);
  assert.throws(() => editCardDocument(document, { action: 'reorder', order: [first, first, copy] }), { status: 400 });
  assert.throws(() => editCardDocument(initialCardDocument(first), { action: 'delete', pageId: first }), { status: 400 });
});

test('card documents reject out of bounds text, duplicate layer IDs and invalid backgrounds', () => {
  const layer = { id: randomUUID(), type: 'text', text: 'تولدت مبارک', color: '#222233', font: 'sans', size: 32, x: 25, y: 50 };
  const page = { id: randomUUID(), background: null, layers: [layer] };
  assert.deepEqual(readCardDocument({ schemaVersion: 1, pages: [page] }).pages[0], page);
  for (const invalid of [{ ...page, background: 'url(https://example.test/a)' }, { ...page, layers: [layer, layer] },
    { ...page, layers: [{ ...layer, x: 101 }] }]) {
    assert.throws(() => readCardDocument({ schemaVersion: 1, pages: [invalid] }), { status: 400 });
  }
});
