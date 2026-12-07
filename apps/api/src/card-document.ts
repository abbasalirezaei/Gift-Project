import { BadRequestException } from '@nestjs/common';
import { MAX_CARD_LAYERS, MAX_CARD_PAGES, type CardDocument, type CardPage, type CardTextLayer } from '@gift/shared';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const color = /^#[\da-f]{6}$/i;
const bad = () => new BadRequestException('ساختار کارت یا عملیات معتبر نیست.');

function object(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw bad();
  return input as Record<string, unknown>;
}

function id(input: unknown) {
  if (typeof input !== 'string' || !uuid.test(input)) throw bad();
  return input.toLowerCase();
}

function integer(value: unknown, min: number, max: number) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw bad();
  return value;
}

function readPage(value: unknown): CardPage {
  const { id: pageId, background, layers } = object(value);
  if (background !== null && (typeof background !== 'string' || !color.test(background))) throw bad();
  if (!Array.isArray(layers) || layers.length > MAX_CARD_LAYERS) throw bad();
  const parsed = layers.map((value: unknown): CardTextLayer => {
    const data = object(value);
    if (data.type !== 'text' || typeof data.text !== 'string' || data.text.length > 500 ||
        typeof data.color !== 'string' || !color.test(data.color) || (data.font !== 'sans' && data.font !== 'serif')) throw bad();
    return { id: id(data.id), type: 'text', text: data.text, color: data.color, font: data.font,
      size: integer(data.size, 10, 96), x: integer(data.x, 0, 100), y: integer(data.y, 0, 100) };
  });
  if (new Set(parsed.map(layer => layer.id)).size !== parsed.length) throw bad();
  return { id: id(pageId), background, layers: parsed };
}

export function readCardDocument(value: unknown): CardDocument {
  const { schemaVersion, pages } = object(value);
  if (schemaVersion !== 1 || !Array.isArray(pages) || !pages.length || pages.length > MAX_CARD_PAGES) throw bad();
  const result = pages.map(readPage);
  if (new Set(result.map(page => page.id)).size !== result.length) throw bad();
  return { schemaVersion: 1, pages: result };
}

export function initialCardDocument(celebrationId: string): CardDocument {
  return { schemaVersion: 1, pages: [{ id: celebrationId, background: null, layers: [] }] };
}

export function editCardDocument(document: CardDocument, input: unknown) {
  const command = object(input);
  if (command.action === 'save') return readCardDocument(command.document);
  if (command.action === 'add') {
    return readCardDocument({ ...document, pages: [...document.pages, readPage(command.page)] });
  }
  if (command.action === 'reorder') {
    if (!Array.isArray(command.order) || command.order.length !== document.pages.length) throw bad();
    const pages = new Map(document.pages.map(page => [page.id, page]));
    return readCardDocument({ ...document, pages: command.order.map((key: unknown) => pages.get(id(key))) });
  }
  const source = id(command.pageId);
  const index = document.pages.findIndex(page => page.id === source);
  if (index < 0) throw bad();
  const pages = [...document.pages];
  if (command.action === 'update') {
    const page = readPage(command.page);
    if (page.id !== source) throw bad();
    pages[index] = page;
  } else if (command.action === 'delete') pages.splice(index, 1);
  else if (command.action === 'duplicate') pages.splice(index + 1, 0, { ...pages[index], id: id(command.newPageId) });
  else throw bad();
  return readCardDocument({ ...document, pages });
}
