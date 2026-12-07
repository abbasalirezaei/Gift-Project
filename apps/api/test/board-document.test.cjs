const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { editBoardDocument, readBoardDocument } = require('../dist/board-document');

const initial = { schemaVersion: 1, layout: 'grid', theme: 'paper', header: { title: '', description: '' }, posts: [] };

test('board post commands preserve order and independently pin, hide, copy and remove', () => {
  const post = { id: randomUUID(), title: 'جشن', text: 'تبریک', pinned: false, hidden: false };
  const copy = randomUUID();
  let document = editBoardDocument(initial, { action: 'add', post });
  document = editBoardDocument(document, { action: 'pin', postId: post.id, value: true });
  document = editBoardDocument(document, { action: 'duplicate', postId: post.id, newPostId: copy });
  document = editBoardDocument(document, { action: 'reorder', order: [copy, post.id] });
  document = editBoardDocument(document, { action: 'hide', postId: copy, value: true });
  assert.deepEqual(document.posts, [{ ...post, id: copy, hidden: true }, { ...post, pinned: true }]);
  assert.throws(() => editBoardDocument(document, { action: 'reorder', order: [copy, copy] }), { status: 400 });
  assert.equal(editBoardDocument(document, { action: 'delete', postId: copy }).posts.length, 1);
});

test('board documents reject inconsistent layouts and excessive post text', () => {
  assert.throws(() => readBoardDocument({ ...initial, layout: 'unknown' }), { status: 400 });
  assert.throws(() => readBoardDocument({
    ...initial, posts: [{ id: randomUUID(), title: '', text: 'a'.repeat(1001), hidden: false, pinned: false }],
  }), { status: 400 });
});
