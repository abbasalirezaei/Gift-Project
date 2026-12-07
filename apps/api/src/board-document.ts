import { BadRequestException } from '@nestjs/common';
import { boardLayouts, boardThemes, MAX_BOARD_POSTS, type BoardDocument, type BoardPost } from '@gift/shared';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const invalid = () => new BadRequestException('ساختار برد یا عملیات معتبر نیست.');

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
}

function id(value: unknown) {
  if (typeof value !== 'string' || !uuid.test(value)) throw invalid();
  return value.toLowerCase();
}

function text(value: unknown, length: number) {
  if (typeof value !== 'string' || value.length > length) throw invalid();
  return value;
}

function post(value: unknown): BoardPost {
  const data = object(value);
  if (typeof data.pinned !== 'boolean' || typeof data.hidden !== 'boolean') throw invalid();
  return { id: id(data.id), title: text(data.title, 120), text: text(data.text, 1000), pinned: data.pinned, hidden: data.hidden };
}

export function readBoardDocument(input: unknown): BoardDocument {
  const data = object(input);
  const header = object(data.header);
  const layout = boardLayouts.find(value => value === data.layout);
  const theme = boardThemes.find(value => value === data.theme);
  if (data.schemaVersion !== 1 || !layout || !theme || !Array.isArray(data.posts) || data.posts.length > MAX_BOARD_POSTS) throw invalid();
  const posts = data.posts.map(post);
  if (new Set(posts.map(item => item.id)).size !== posts.length) throw invalid();
  return { schemaVersion: 1, layout, theme, header: { title: text(header.title, 120), description: text(header.description, 240) }, posts };
}

export function editBoardDocument(document: BoardDocument, input: unknown): BoardDocument {
  const operation = object(input);
  if (operation.action === 'save') return readBoardDocument(operation.document);
  if (operation.action === 'add') return readBoardDocument({ ...document, posts: [...document.posts, post(operation.post)] });
  if (operation.action === 'reorder') {
    if (!Array.isArray(operation.order) || operation.order.length !== document.posts.length) throw invalid();
    const indexed = new Map(document.posts.map(item => [item.id, item]));
    return readBoardDocument({ ...document, posts: operation.order.map(value => indexed.get(id(value))) });
  }
  const postId = id(operation.postId);
  const index = document.posts.findIndex(item => item.id === postId);
  if (index < 0) throw invalid();
  const posts = [...document.posts];
  if (operation.action === 'delete') posts.splice(index, 1);
  else if (operation.action === 'update') {
    const updated = post(operation.post);
    if (updated.id !== postId) throw invalid();
    posts[index] = updated;
  } else if (operation.action === 'duplicate') {
    posts.splice(index + 1, 0, { ...posts[index], id: id(operation.newPostId), pinned: false });
  } else if (operation.action === 'pin' || operation.action === 'hide') {
    if (typeof operation.value !== 'boolean') throw invalid();
    posts[index] = operation.action === 'pin' ? { ...posts[index], pinned: operation.value } : { ...posts[index], hidden: operation.value };
  } else throw invalid();
  return readBoardDocument({ ...document, posts });
}
