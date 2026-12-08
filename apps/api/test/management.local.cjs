const assert = require('node:assert/strict');
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const test = require('node:test');

const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, '127.0.0.1');
assert.equal(database.pathname, '/gift_stage_b');

const { createApiApp } = require('../dist/main');
const { prisma } = require('../dist/db');

test('message moderation preserves financial records and organizer scopes', async (t) => {
  const app = await createApiApp();
  t.after(async () => { await app.close(); await prisma.$disconnect(); });
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  async function account(displayName) {
    const user = await prisma.user.create({ data: { displayName } });
    const token = randomBytes(32).toString('base64url');
    await prisma.authSession.create({ data: {
      userId: user.id, tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
    } });
    return { ...user, token };
  }
  const [owner, coAdmin, outsider] = await Promise.all(['میزبان آزمایشی', 'هم‌مدیر آزمایشی', 'بازدیدکننده'].map(account));
  const slug = `moderation-${randomUUID()}`;
  const celebration = await prisma.celebration.create({ data: {
    slug, title: 'جشن آزمایشی', occasion: 'OTHER', currency: 'IRR', status: 'ACTIVE', visibility: 'UNLISTED',
    members: { create: [{ userId: owner.id, role: 'OWNER' }, { userId: coAdmin.id, role: 'CO_ADMIN' }] },
  } });
  const contribution = await prisma.contribution.create({ data: {
    celebrationId: celebration.id, type: 'FINANCIAL', status: 'CONFIRMED', amount: 12000n, anonymous: true,
    guestName: 'نام محرمانه', message: { create: { body: 'تبریک عمومی', visibility: 'PUBLIC' } },
    payments: { create: { provider: 'fixture', amount: 12000n, currency: 'IRR', status: 'SUCCEEDED',
      idempotencyKey: randomUUID(), transactions: { create: { provider: 'fixture', type: 'CAPTURE' } },
    } },
  } });
  async function call(path, status, user, body, method = body === undefined ? 'GET' : 'POST') {
    const response = await fetch(`${base}/api/${path}`, { method,
      headers: { 'content-type': 'application/json', ...(user ? { cookie: `gift_session=${user.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) });
    assert.equal(response.status, status, path);
    return status === 204 ? undefined : response.json();
  }
  const manage = `owner/celebrations/${slug}`;
  const secondSession = await prisma.authSession.create({ data: {
    userId: owner.id, tokenHash: createHash('sha256').update(randomBytes(32)).digest('hex'),
    expiresAt: new Date(Date.now() + 60_000),
  } });
  const activeSessions = (await call('account/sessions', 200, owner)).items;
  assert.equal(activeSessions.length, 2);
  assert.equal(activeSessions[0].current, true);
  assert.equal(activeSessions[0].tokenHash, undefined);
  await call(`account/sessions/${activeSessions[0].id}/revoke`, 404, owner, {});
  await call(`account/sessions/${secondSession.id}/revoke`, 404, coAdmin, {});
  await call(`account/sessions/${secondSession.id}/revoke`, 201, owner, {});
  assert.equal((await call('account/sessions', 200, owner)).items.length, 1);
  const suggestions = `celebrations/${slug}/gift/suggestions`;
  await call(suggestions, 401);
  await call(suggestions, 400, outsider, { requestId: randomUUID(), title: '   ' });
  const proposal = { requestId: randomUUID(), title: ' کتاب ', description: ' هدیهٔ گروهی ' };
  const suggestion = await call(suggestions, 201, outsider, proposal);
  assert.deepEqual(await call(suggestions, 201, outsider, proposal), suggestion);
  await call(suggestions, 409, owner, proposal);
  assert.equal(suggestion.title, 'کتاب');
  assert.equal(suggestion.mine, true);
  assert.equal(suggestion.authorId, undefined);
  const suggestionPath = `${suggestions}/${suggestion.id}`;
  assert.equal((await call(suggestionPath, 200, owner)).mine, false);
  await call(suggestionPath, 404, owner, { title: 'تغییر عنوان' }, 'PATCH');
  assert.equal((await call(suggestionPath, 200, outsider, { description: null }, 'PATCH')).description, null);
  await prisma.celebration.update({ where: { id: celebration.id }, data: { visibility: 'PRIVATE' } });
  await call(suggestions, 404, outsider);
  assert.equal((await call(suggestions, 200, coAdmin)).items.length, 1);
  await call(suggestionPath, 200, coAdmin, undefined, 'DELETE');
  await call(suggestionPath, 404, coAdmin);
  await prisma.celebration.update({ where: { id: celebration.id }, data: { visibility: 'UNLISTED' } });
  const votePath = `celebrations/${slug}/gift/vote`;
  const poll = `${manage}/gift/votes`;
  const firstOption = await call(suggestions, 201, owner, { title: 'قلم', requestId: randomUUID() });
  const secondOption = await call(suggestions, 201, owner, { title: 'دفتر', requestId: randomUUID() });
  await call(votePath, 401);
  assert.deepEqual(await call(votePath, 200, outsider), { open: false, suggestionId: null, selectedGift: null });
  await call(votePath, 409, outsider, { suggestionId: firstOption.id });
  await call(poll, 404, outsider);
  await call(poll + '/state', 404, outsider, { open: true });
  await call(poll + '/state', 201, coAdmin, { open: true });
  await call(poll + '/select', 409, owner, { suggestionId: firstOption.id });
  await call(votePath, 404, outsider, { suggestionId: suggestion.id });
  const concurrentVotes = await Promise.all([firstOption, secondOption].map(option =>
    fetch(`${base}/api/${votePath}`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: `gift_session=${outsider.token}` },
      body: JSON.stringify({ suggestionId: option.id }),
    })));
  assert.deepEqual(concurrentVotes.map(result => result.status).sort(), [201, 409]);
  const { suggestionId } = await call(votePath, 200, outsider);
  assert.ok([firstOption.id, secondOption.id].includes(suggestionId));
  assert.deepEqual(await call(votePath, 201, outsider, { suggestionId }), { suggestionId });
  assert.equal(await prisma.giftVote.count({ where: { celebrationId: celebration.id } }), 1);
  await call(votePath, 200, owner, undefined, 'DELETE');
  assert.equal((await call(votePath, 200, outsider)).suggestionId, suggestionId);
  await call(votePath, 200, outsider, undefined, 'DELETE');
  assert.equal((await call(votePath, 200, outsider)).suggestionId, null);
  await call(votePath, 201, outsider, { suggestionId: secondOption.id });
  await call(poll + '/state', 201, owner, { open: false });
  await call(votePath, 409, outsider, undefined, 'DELETE');
  const results = await call(poll, 200, coAdmin);
  assert.equal(results.voteCount, 1);
  assert.equal(results.canChoose, false);
  assert.equal(results.items.find(item => item.id === secondOption.id).votes, 1);
  await call(poll + '/select', 404, coAdmin, { suggestionId: secondOption.id });
  const finalGift = await call(poll + '/select', 201, owner, { suggestionId: secondOption.id });
  assert.equal(finalGift.selectedGift.title, 'دفتر');
  assert.deepEqual((await call(votePath, 200, outsider)).selectedGift, finalGift.selectedGift);
  await call(poll + '/select', 409, owner, { suggestionId: firstOption.id });
  await call(poll + '/state', 409, owner, { open: true });
  await call(`${suggestions}/${secondOption.id}`, 404, owner, undefined, 'DELETE');
  await call('design-assets', 401);
  const catalog = await call('design-assets', 200, owner);
  assert.equal(catalog.schemaVersion, 1);
  assert.deepEqual(Object.keys(catalog.categories), ['sticker', 'background', 'font', 'theme']);
  for (const [category, items] of Object.entries(catalog.categories)) {
    assert.ok(items.length);
    assert.deepEqual((await call(`design-assets?category=${category}`, 200, coAdmin)).items, items);
  }
  await call('design-assets?category=constructor', 400, owner);
  await call('design-assets?category=theme&category=font', 400, owner);
  const endpoint = `${manage}/moderation/${contribution.id}`;
  const wall = `celebrations/${slug}/wall`;
  await call(endpoint, 404, outsider, { action: 'hide' });
  await call(`${manage}/participants`, 404, outsider);
  assert.equal((await call(`${manage}/participants`, 200, coAdmin)).owner, false);
  await call(endpoint, 201, coAdmin, { action: 'pin' });
  assert.equal((await call(wall, 200)).pinned[0].author, 'ناشناس');
  await call(endpoint, 201, owner, { action: 'hide' });
  assert.deepEqual((await call(wall, 200)).items, []);
  await call(endpoint, 201, owner, { action: 'restore' });
  assert.equal((await call(wall, 200)).items[0].id, contribution.id);
  await call(endpoint, 400, owner, { action: 'remove' });
  await call(endpoint, 201, owner, { action: 'remove', confirmed: true });
  assert.deepEqual((await call(wall, 200)).items, []);
  const managed = await call(`${manage}/moderation`, 200, owner);
  assert.equal(managed.items[0].body, null);
  const entries = await call(`${manage}/contributions?type=FINANCIAL&status=CONFIRMED`, 200, owner);
  assert.equal(entries.items[0].amount, '12000');
  assert.equal(entries.items[0].author, 'ناشناس');
  assert.equal(await prisma.paymentTransaction.count({ where: { payment: { contributionId: contribution.id } } }), 1);
  const financialPath = `${manage}/finances`;
  await call(financialPath, 401);
  await call(financialPath, 404, outsider);
  const capture = await call(financialPath, 200, coAdmin);
  assert.equal(capture.gross, '12000');
  assert.equal(capture.net, '12000');
  assert.equal(capture.items[0].amount, '12000');
  assert.equal(capture.items[0].type, 'CAPTURE');
  assert.equal(capture.items[0].metadata, undefined);
  await call(financialPath + '?after=' + randomUUID(), 400, owner);
  assert.deepEqual((await call(financialPath + '?after=' + capture.items[0].id, 200, owner)).items, []);
  await prisma.refund.create({ data: {
    paymentId: capture.items[0].paymentId, status: 'SUCCEEDED', amount: 2000n, idempotencyKey: randomUUID(),
  } });
  await prisma.paymentTransaction.create({ data: {
    paymentId: capture.items[0].paymentId, provider: 'fixture', type: 'REFUND', metadata: { amount: '2000' },
  } });
  const refunded = await call(financialPath, 200, owner);
  assert.equal(refunded.refunded, '2000');
  assert.equal(refunded.net, '10000');
  assert.equal(refunded.items.find(item => item.type === 'REFUND').amount, '-2000');
  const asset = await prisma.mediaAsset.create({ data: {
    ownerId: owner.id, storageProvider: 'S3', storageKey: `stage-d-fixture/${randomUUID()}`, status: 'READY', contentType: 'image/png',
  } });
  await prisma.celebration.update({ where: { id: celebration.id }, data: { coverId: asset.id } });
  assert.equal((await call(`${manage}/media`, 200, coAdmin)).items[0].id, asset.id);
  await call(`${manage}/media/${asset.id}/detach`, 201, coAdmin, { confirmed: true });
  assert.deepEqual((await call(`${manage}/media`, 200, owner)).items, []);
  assert.equal((await prisma.mediaAsset.findUniqueOrThrow({ where: { id: asset.id } })).status, 'READY');

  const requestId = randomUUID();
  await call(`${manage}/share-links`, 404, coAdmin, { requestId });
  const share = await call(`${manage}/share-links`, 201, owner, { requestId });
  assert.ok(share.token);
  assert.equal((await call(`${manage}/share-links`, 201, owner, { requestId })).token, undefined);
  assert.deepEqual(await call('share-links/validate', 201, undefined, { token: share.token }), { slug });
  await prisma.celebration.update({ where: { id: celebration.id }, data: { visibility: 'PRIVATE' } });
  await call('share-links/validate', 404, undefined, { token: share.token });
  await prisma.celebration.update({ where: { id: celebration.id }, data: { visibility: 'UNLISTED' } });
  await call(`${manage}/share-links/${requestId}/revoke`, 201, owner, {});
  await call('share-links/validate', 404, undefined, { token: share.token });

  const analytics = await call(`${manage}/analytics`, 200, coAdmin);
  assert.equal(analytics.participants, 2);
  assert.deepEqual(analytics.contributions, [{ type: 'FINANCIAL', status: 'CONFIRMED', count: 1, amount: '12000' }]);
  assert.deepEqual(analytics.messages, []);
  assert.deepEqual(analytics.views, { total: '0', uniqueBrowsers: '0' });
  const views = `celebrations/${slug}/views`;
  const firstView = { viewId: randomUUID(), visitorId: randomUUID() };
  await call(views, 204, undefined, firstView);
  await call(views, 204, undefined, firstView);
  await call(views, 204, undefined, { ...firstView, viewId: randomUUID() });
  await call(views, 204, undefined, { viewId: randomUUID(), visitorId: randomUUID() });
  await call(views, 204, undefined, { viewId: randomUUID(), visitorId: null });
  await call(views, 400, undefined, { viewId: 'invalid' });
  await prisma.celebration.update({ where: { id: celebration.id }, data: { status: 'PAUSED' } });
  await call(views, 404, undefined, { viewId: randomUUID() });
  await prisma.celebration.update({ where: { id: celebration.id }, data: { status: 'ACTIVE' } });
  const counted = await call(`${manage}/analytics`, 200, coAdmin);
  assert.deepEqual(counted.views, { total: '4', uniqueBrowsers: '2' });
  await call(`${manage}/analytics`, 404, outsider);
  const activity = await call(`${manage}/activity`, 200, owner);
  assert.ok(activity.events.some(event => event.type === 'MESSAGE_REMOVED'));
  assert.ok(activity.events.some(event => event.type === 'SHARE_REVOKED'));
  assert.ok(!JSON.stringify(activity).includes(share.token));

  const settings = { messageOnlyEnabled: false, guestMessagesEnabled: false, requireName: true, requireEmail: false,
    requireAccount: true, anonymousEnabled: false, privateMessagesEnabled: true, showAmounts: false, showTotal: false };
  await call(`${manage}/settings`, 404, coAdmin, settings);
  await call(`${manage}/settings`, 400, owner, { ...settings, arbitrary: true });
  await call(`${manage}/settings`, 201, owner, settings);
  assert.deepEqual((await call(`${manage}/settings`, 200, owner)).settings, settings);
  assert.equal((await call(`celebrations/${slug}`, 200)).memberMessages, false);

  await prisma.celebrationDesign.create({ data: {
    celebrationId: celebration.id, displayMode: 'CARD', design: { appearance: { title: 'ظاهر پیشین' } },
  } });
  const cardPath = `${manage}/card`;
  const publication = `${manage}/design-publication`;
  const publicPage = `celebrations/${slug}`;
  const publishedMedia = `${publicPage}/published-card/media/${asset.id}`;
  await call(publication, 401);
  await call(publication, 404, outsider);
  assert.equal((await call(publication, 200, coAdmin)).design, null);
  await call(cardPath, 404, outsider);
  const initial = await call(cardPath, 200, owner);
  assert.equal(initial.version, 0);
  assert.equal(initial.legacy.appearance.title, 'ظاهر پیشین');
  const pageId = randomUUID();
  const page = { id: pageId, background: '#fffabc', layers: [] };
  const result = await call(cardPath + '/edit', 201, coAdmin, { version: 0, command: { action: 'add', page } });
  assert.equal(result.version, 1);
  await call(cardPath + '/edit', 409, owner, { version: 0, command: { action: 'add', page } });
  const reordered = await call(cardPath + '/edit', 201, owner, {
    version: 1, command: { action: 'reorder', order: [pageId, initial.document.pages[0].id] },
  });
  assert.equal(reordered.document.pages[0].id, pageId);
  const reread = await call(cardPath, 200, owner);
  assert.equal(reread.legacy.appearance.title, 'ظاهر پیشین');
  assert.deepEqual(reread.document, reordered.document);
  const mediaLayer = { id: randomUUID(), type: 'image', assetId: asset.id, width: 40, x: 50, y: 50 };
  const sticker = { id: randomUUID(), type: 'sticker', sticker: 'heart', size: 44, x: 60, y: 60 };
  const layeredPage = { ...reordered.document.pages[0], layers: [sticker, mediaLayer] };
  const update = { version: 2, command: { action: 'update', pageId, page: layeredPage } };
  await call(cardPath + '/edit', 400, coAdmin, update);
  const layered = await call(cardPath + '/edit', 201, owner, update);
  assert.deepEqual(layered.document.pages[0].layers, [sticker, mediaLayer]);
  assert.equal(await prisma.cardDocumentAsset.count({ where: { celebrationId: celebration.id, mediaId: asset.id } }), 1);
  await call(cardPath + '/media/' + asset.id, 404, outsider);
  const detached = await call(cardPath + '/edit', 201, coAdmin, {
    version: 3, command: { action: 'update', pageId, page: { ...layeredPage, layers: [mediaLayer, sticker] } },
  });
  assert.equal(detached.document.pages[0].layers[0].type, 'image');
  assert.equal((await call(publicPage, 200)).publishedDesign, null);
  assert.deepEqual((await call(publication, 200, coAdmin)).design, { kind: 'CARD', document: detached.document });
  await call(publishedMedia, 404);
  await call(publication, 404, coAdmin, { kind: 'CARD', version: 4 });
  await call(publication, 409, owner, { kind: 'CARD', version: 3 });
  await call(publication, 201, owner, { kind: 'CARD', version: 4 });
  assert.deepEqual((await call(publicPage, 200)).publishedDesign, { kind: 'CARD', document: detached.document });
  assert.equal((await call(publication, 200, owner)).publishedVersion, 4);
  const cloned = await call(manage + '/clone', 201, owner, {});
  const copy = await call(`owner/celebrations/${cloned.slug}/card`, 200, owner);
  assert.deepEqual(copy.document.pages[0].layers, [mediaLayer, sticker]);
  assert.equal((await call(`owner/celebrations/${cloned.slug}/design-publication`, 200, owner)).publishedVersion, null);
  await call(cardPath + '/edit', 201, coAdmin, {
    version: 4, command: { action: 'update', pageId, page: { ...layeredPage, layers: [sticker] } },
  });
  assert.equal((await prisma.cardDocumentAsset.findFirstOrThrow({ where: { celebrationId: celebration.id, mediaId: asset.id } })).active, false);
  assert.equal((await prisma.cardDocumentAsset.findFirstOrThrow({ where: { celebrationId: celebration.id, mediaId: asset.id } })).published, true);
  assert.deepEqual((await call(publicPage, 200)).publishedDesign.document, detached.document);
  await call(cardPath + '/media/' + asset.id, 404, coAdmin);
  await call(publication, 201, owner, { kind: 'CARD', version: 5 });
  assert.equal((await prisma.cardDocumentAsset.findFirstOrThrow({ where: { celebrationId: celebration.id, mediaId: asset.id } })).published, false);
  await call(publishedMedia, 404);
  const restored = await call(cardPath + '/edit', 201, coAdmin, {
    version: 5, command: { action: 'update', pageId, page: { ...layeredPage, layers: [mediaLayer, sticker] } },
  });
  assert.equal(restored.document.pages[0].layers[0].assetId, asset.id);
  assert.equal((await prisma.cardDocumentAsset.findFirstOrThrow({ where: { celebrationId: celebration.id, mediaId: asset.id } })).active, true);

  await call(manage + '/display-mode', 201, owner, { displayMode: 'BOARD' });
  const boardPath = manage + '/board';
  const board = await call(boardPath, 200, owner);
  assert.equal(board.legacy.appearance.title, 'ظاهر پیشین');
  await call(boardPath, 404, outsider);
  const post = { id: randomUUID(), title: 'برد جشن', text: 'خوش آمدید', pinned: false, hidden: false };
  const added = await call(boardPath + '/edit', 201, coAdmin, { version: 0, command: { action: 'add', post } });
  await call(boardPath + '/edit', 409, owner, { version: 0, command: { action: 'add', post } });
  const newPostId = randomUUID();
  const pinned = await call(boardPath + '/edit', 201, owner, { version: added.version, command: { action: 'pin', postId: post.id, value: true } });
  const duplicate = await call(boardPath + '/edit', 201, owner, { version: pinned.version, command: { action: 'duplicate', postId: post.id, newPostId } });
  const latest = await call(boardPath + '/edit', 201, owner, { version: duplicate.version, command: { action: 'reorder', order: [newPostId, post.id] } });
  assert.deepEqual(latest.document.posts, [{ ...post, id: newPostId }, { ...post, pinned: true }]);
  assert.deepEqual((await call(boardPath, 200, owner)).document, latest.document);
  assert.equal((await call(publicPage, 200)).publishedDesign, null);
  const moderated = await call(boardPath + '/edit', 201, coAdmin, {
    version: latest.version, command: { action: 'hide', postId: newPostId, value: true },
  });
  assert.equal((await call(publication, 200, coAdmin)).design.document.posts.length, 1);
  await prisma.celebration.update({ where: { id: celebration.id }, data: { status: 'DRAFT', visibility: 'PRIVATE' } });
  await call(publicPage, 404);
  await call(publication, 409, owner, { kind: 'BOARD', version: moderated.version });
  await call(publication, 201, owner, { kind: 'BOARD', version: moderated.version, visibility: 'UNLISTED' });
  const publishedBoard = (await call(publicPage, 200)).publishedDesign;
  assert.equal(publishedBoard.kind, 'BOARD');
  assert.deepEqual(publishedBoard.document.posts, [{ ...post, pinned: true }]);
  const newerBoard = await call(boardPath + '/edit', 201, coAdmin, {
    version: moderated.version, command: { action: 'delete', postId: post.id },
  });
  assert.deepEqual((await call(publicPage, 200)).publishedDesign, publishedBoard);
  await call(publication, 201, owner, { kind: 'BOARD', version: newerBoard.version });
  assert.deepEqual((await call(publicPage, 200)).publishedDesign.document.posts, []);
  await prisma.celebration.update({ where: { id: celebration.id }, data: { visibility: 'PRIVATE' } });
  await call(publicPage, 404);
  await call(publishedMedia, 404);
  assert.equal(await prisma.contribution.count({ where: { celebrationId: celebration.id } }), 1);
});
