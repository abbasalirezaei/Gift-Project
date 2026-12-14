const { createServer } = require('node:http');
const { createHash } = require('node:crypto');

const user = {
  id: '955856d5-3adb-4b93-97d9-85a03ab73886',
  email: 'browser@example.test',
  displayName: 'حساب آزمون',
};
const token = 'a'.repeat(43);
let accountLocale = 'fa-IR';
let walletBalance = 100000n;
const walletTransfers = new Map();
const walletReservations = new Map();
const calendarReminders = new Map();
let catalogStickerActive = true;
const accountSessions = [
  { id: '955856d5-3adb-4b93-97d9-85a03ab73886', current: true, createdAt: '2026-12-01T10:00:00Z', expiresAt: '2035-01-01T10:00:00Z' },
  { id: '7d1bb3f4-865d-4046-831e-0094f9fa8286', current: false, createdAt: '2026-11-27T10:00:00Z', expiresAt: '2035-01-01T10:00:00Z' },
];
const inviteToken = 'b'.repeat(43);
const uploads = new Map();
const management = {
  slug: 'managed-fixture', title: 'جشن مدیریتی آزمایشی', status: 'ACTIVE', visibility: 'UNLISTED',
  managementRole: 'OWNER', beneficiary: null, displayMode: 'CARD',
  messageCount: 2, contributionCount: 3, expiresAt: null, archivedAt: null,
  createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T10:00:00.000Z',
  messagePage: { items: [{ id: 'private-note', author: 'میزبان', body: 'Private host note' }], nextCursor: null },
  recipientPreview: {
    messagePage: { items: [{ id: 'recipient-one', author: 'آوا', body: 'بهترین‌ها برای تو' }], nextCursor: 'recipient-next' },
    publishedDesign: { kind: 'CARD', document: { schemaVersion: 1, pages: [{
      id: 'published-page', background: '#eee8f9', layers: [{
        id: 'published-title', type: 'text', text: 'جشن تولدت مبارک', color: '#173c32', font: 'sans', size: 36, x: 50, y: 50,
      }],
    }] } },
  },
};
const organizerMessage = { id: 'a4d64c7b-72e0-477b-9ba7-04db433f7cd9', body: 'پیام مدیریتی آزمایشی',
  author: 'ناشناس', visibility: 'PUBLIC', moderationStatus: 'VISIBLE', hiddenByHost: false, pinnedAt: null,
  removedByHostAt: null, createdAt: '2026-12-01T10:00:00.000Z' };
const organizerPath = '/api/owner/celebrations/organize-fixture';
const editorPath = '/api/owner/celebrations/editor-fixture';
const boardEditorPath = '/api/owner/celebrations/board-editor-fixture';
const boardEditorDocument = {
  version: 0,
  document: {
    schemaVersion: 1, layout: 'grid', theme: 'paper', header: { title: '', description: '' },
    posts: [],
  },
  legacy: {},
};
const publicationFixtures = new Map([
  ['publication-card', {
    celebration: { slug: 'publication-card', title: 'جشن کارت', status: 'DRAFT', visibility: 'PRIVATE', displayMode: 'CARD' },
    document: { schemaVersion: 1, pages: [{ id: '955856d5-3adb-4b93-97d9-85a03ab73886', background: '#eee8f9',
      layers: [{ id: '7d1bb3f4-865d-4046-831e-0094f9fa8286', type: 'text', text: 'تبریک روی کارت', color: '#173c32', font: 'sans', size: 32, x: 50, y: 30 }],
    }] },
  }],
  ['publication-board', {
    celebration: { slug: 'publication-board', title: 'جشن برد', status: 'DRAFT', visibility: 'PRIVATE', displayMode: 'BOARD' },
    document: { schemaVersion: 1, layout: 'masonry', theme: 'mint', header: { title: 'برد خاطره‌ها', description: '' },
      posts: [{ id: '7d1bb3f4-865d-4046-831e-0094f9fa8286', title: 'اولین خاطره', text: 'روزهای خوب', pinned: true, hidden: false }],
    },
  }],
]);
const giftSlug = 'gift-fixture';
const giftSuggestions = [{
  id: '955856d5-3adb-4b93-97d9-85a03ab73886', title: 'کتاب شعر', description: null, mine: false,
}];
let giftVote = null;
const pollOrganizerPath = '/api/owner/celebrations/poll-fixture';
const organizerGiftPath = `${pollOrganizerPath}/gift/votes`;
const pollEntries = [
  { id: '955856d5-3adb-4b93-97d9-85a03ab73886', title: 'جعبهٔ موسیقی', description: 'برای یادگاری', votes: 3 },
  { id: '7d1bb3f4-865d-4046-831e-0094f9fa8286', title: 'مجموعهٔ شعر', description: null, votes: 0 },
];
let pollOpen = false;
let pollGift = null;
const checkoutPayments = new Map();
const checkoutSlug = 'checkout-fixture';
const refundOrganizerPath = '/api/owner/celebrations/refund-fixture';
const paidFixtureId = '4bf53969-5f1a-471d-a890-671c714308b8';
const refunds = [];
const notificationFixture = [
  { id: '955856d5-3adb-4b93-97d9-85a03ab73886', type: 'REMINDER', title: 'یادآوری مناسبت', body: 'زمان یادآوری رسید.',
    readAt: null, createdAt: '2026-12-08T10:00:00.000Z' },
  { id: '7d1bb3f4-865d-4046-831e-0094f9fa8286', type: 'DELIVERY', title: 'تحویل جشن', body: 'جشن آماده شد.',
    readAt: null, createdAt: '2026-12-08T09:00:00.000Z' },
];
const editorDocument = {
  version: 0,
  document: { schemaVersion: 1, pages: [{ id: '955856d5-3adb-4b93-97d9-85a03ab73886', background: null, layers: [] }] },
  legacy: { cardTheme: 'TAZHIB' },
};
const fixtureAsset = '7d1bb3f4-865d-4046-831e-0094f9fa8286';
let attached = true;
let shareLink = null;
let settings = { messageOnlyEnabled: true, guestMessagesEnabled: true, requireName: false, requireEmail: false,
  requireAccount: false, anonymousEnabled: true, privateMessagesEnabled: true, showAmounts: true, showTotal: true };

createServer(async (request, response) => {
  response.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:3382');
  response.setHeader('Access-Control-Allow-Credentials', 'true');
  response.setHeader('Access-Control-Allow-Headers', 'content-type,x-amz-checksum-sha256');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  const send = (status, data) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(data));
  };
  const url = new URL(request.url, 'http://127.0.0.1');
  const assetId = url.pathname.split('/')[3];
  if (request.method === 'POST' && url.pathname === '/api/share-links/validate') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    return shareLink && !shareLink.revokedAt && JSON.parse(raw).token === inviteToken
      ? send(201, { slug: 'card-fixture' }) : send(404, {});
  }
  if (request.method === 'OPTIONS' || url.pathname === '/api/health') {
    return send(200, {});
  }
  if (request.method === 'PUT' && url.pathname === `/api/mock-upload/${assetId}`) {
    const asset = uploads.get(assetId);
    if (!asset) return send(404, {});
    const parts = [];
    for await (const chunk of request) parts.push(chunk);
    const bytes = Buffer.concat(parts);
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (digest !== asset.checksumSha256 || bytes.length !== asset.sizeBytes) return send(400, {});
    asset.bytes = bytes;
    return send(200, {});
  }
  if (request.method === 'POST' && url.pathname === '/api/auth/password/login') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    try {
      const { email, password } = JSON.parse(raw);
      if (email === user.email && password === 'fixture-password') {
        response.setHeader('Set-Cookie', `gift_session=${token}; HttpOnly; Path=/; SameSite=Lax`);
        return send(200, { user });
      }
    } catch {
      return send(400, { message: 'درخواست معتبر نیست.' });
    }
    return send(401, { message: 'ایمیل یا رمز عبور صحیح نیست.' });
  }
  if (request.method === 'POST' && url.pathname === '/api/invitations/inspect') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    if (JSON.parse(raw).token !== inviteToken) return send(404, {});
    return send(200, { expiresAt: '2035-01-01T00:00:00.000Z' });
  }
  const note = { id: 'a4d64c7b-72e0-477b-9ba7-04db433f7cd9', body: 'پیام عمومی آزمون', author: 'ناشناس' };
  const messagePage = { items: [note], nextCursor: null };
  if (request.method === 'GET' && ['s', 'b'].some(char => url.pathname === '/api/recipient/' + char.repeat(43))) {
    return send(200, { status: 'SENT', scheduledFor: '2026-12-01T10:00:00.000Z', deliveredAt: '2026-12-01T10:00:00.000Z' });
  }
  if (request.method === 'GET' && url.pathname === '/api/recipient/' + 'p'.repeat(43)) {
    return send(200, { status: 'SCHEDULED', scheduledFor: new Date(Date.now() + 120000).toISOString(), deliveredAt: null });
  }
  if (request.method === 'GET' && ['s', 'b'].some(char => url.pathname === '/api/recipient/' + char.repeat(43) + '/content')) {
    const board = url.pathname.includes('b'.repeat(43));
    const fixture = publicationFixtures.get(board ? 'publication-board' : 'publication-card');
    return send(200, {
      ...fixture.celebration, beneficiary: null, messagePage,
      publishedDesign: { kind: fixture.celebration.displayMode, document: fixture.document },
      selectedGift: { title: 'یادگاری گروهی', description: null },
    });
  }
  const galleryFixture = '/api/recipient/' + 's'.repeat(43);
  if (request.method === 'POST' && url.pathname === galleryFixture + '/thanks') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    return send(201, { text: JSON.parse(raw).text });
  }
  if (request.method === 'GET' && url.pathname === galleryFixture + '/gallery') {
    const after = url.searchParams.get('after');
    return send(200, { items: [{ id: after ? note.id : fixtureAsset }], nextCursor: after ? null : fixtureAsset });
  }
  if (request.method === 'GET' && url.pathname.startsWith(galleryFixture + '/media/')) {
    response.writeHead(200, { 'Content-Type': 'image/png' });
    response.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aA1sAAAAASUVORK5CYII=', 'base64'));
    return;
  }
  if (request.method === 'GET' && url.pathname === '/api/celebrations/' + checkoutSlug) {
    return send(200, {
      slug: checkoutSlug, title: 'جشن مشارکت', displayMode: 'CARD', beneficiary: null, messagePage,
      gifts: { currency: 'IRR', goal: null, total: '0', recent: [] },
    });
  }
  const checkoutPath = `/api/celebrations/${checkoutSlug}/payments`;
  if (url.pathname === checkoutPath || url.pathname.startsWith(checkoutPath + '/')) {
    const signedIn = request.headers.cookie === `gift_session=${token}`;
    const guest = request.headers['x-gift-checkout-token'];
    const owner = signedIn ? token : typeof guest === 'string' && /^[\w-]{43}$/.test(guest) ? guest : null;
    if (request.method === 'GET' && url.pathname === checkoutPath + '/options') {
      return send(200, { title: 'جشن مشارکت', currency: 'IRR', signedIn, guestAllowed: true,
        requireName: false, requireEmail: false, anonymousAllowed: true });
    }
    if (!owner) return send(401, {});
    if (request.method === 'POST' && url.pathname === checkoutPath) {
      let raw = '';
      for await (const chunk of request) raw += chunk;
      const { amount, requestId } = JSON.parse(raw);
      if (!/^[1-9]\d{0,17}$/.test(amount) || !/^[\da-f-]{36}$/i.test(requestId)) return send(400, {});
      const record = checkoutPayments.get(requestId);
      if (record && (record.owner !== owner || record.dto.amount !== amount)) return send(409, {});
      if (record) return send(201, record.dto);
      const dto = { id: requestId, status: 'PENDING', amount, currency: 'IRR', createdAt: '2026-12-08T00:00:00.000Z' };
      checkoutPayments.set(requestId, { owner, dto });
      return send(201, dto);
    }
    const [id, action] = url.pathname.slice(checkoutPath.length + 1).split('/');
    const record = checkoutPayments.get(id);
    if (!record || record.owner !== owner) return send(404, {});
    if (request.method === 'GET' && !action) return send(200, record.dto);
    if (request.method === 'POST' && action === 'simulate') {
      let raw = '';
      for await (const chunk of request) raw += chunk;
      const { outcome } = JSON.parse(raw);
      if (!['SUCCEEDED', 'FAILED', 'CANCELLED'].includes(outcome)) return send(400, {});
      if (record.dto.status !== 'PENDING' && record.dto.status !== outcome) return send(409, {});
      record.dto.status = outcome;
      return send(201, record.dto);
    }
  }
  if (request.method === 'GET' && url.pathname === '/api/celebrations/' + giftSlug) {
    return send(200, { slug: giftSlug, title: 'جشن کتاب', displayMode: 'CARD', beneficiary: null, messagePage });
  }
  const publicFixture = url.pathname.match(/^\/api\/celebrations\/(publication-(?:board|card))$/);
  if (request.method === 'GET' && publicFixture) {
    const fixture = publicationFixtures.get(publicFixture[1]);
    if (!fixture.publishedDesign || fixture.celebration.visibility === 'PRIVATE') return send(404, {});
    return send(200, { ...fixture.celebration, publishedDesign: fixture.publishedDesign, messagePage });
  }
  if (request.method === 'GET' && ['/api/celebrations/by-slug/card-fixture', '/api/celebrations/card-fixture', '/api/celebrations/board-fixture'].includes(url.pathname)) {
    return send(200, {
      slug: url.pathname.split('/').at(-1), title: 'جشن آزمون', displayMode: url.pathname.endsWith('board-fixture') ? 'BOARD' : 'CARD',
      beneficiary: null, messagePage,
      acceptsMessages: true, memberMessages: true, allowsAnonymous: true, allowsPrivate: true,
    });
  }
  if (request.method === 'GET' && url.pathname === '/api/celebrations/card-fixture/wall') return send(200, messagePage);
  if (request.method === 'POST' && url.pathname === '/api/celebrations/card-fixture/messages') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    const valid = body.visibility === 'PRIVATE_TO_HOST' && typeof body.requestId === 'string' &&
      ((body.kind === 'MESSAGE' && body.anonymous && body.name === null && body.color === 'teal' && body.font === 'nazanin' && body.text.includes('🎉')) ||
       (body.kind === 'SIGNATURE' && body.name === 'مریم' && !body.anonymous));
    return valid ? send(201, { ok: true }) : send(400, {});
  }
  const localizationSession = request.headers.cookie === `gift_session=${'l'.repeat(43)}`;
  if (request.headers.cookie !== `gift_session=${token}` && !localizationSession) return send(401, {});
  if (request.method === 'GET' && url.pathname === '/api/account/preferences') {
    return send(200, { preferredLocale: localizationSession ? accountLocale : 'fa-IR', emailNotificationsEnabled: true });
  }
  if (request.method === 'GET' && url.pathname === '/api/account/wallet') {
    return send(200, { balanceToman: walletBalance.toString(), testCredit: true, items: [...walletTransfers.values()].reverse(),
      reservations: [...walletReservations.values()] });
  }
  if (request.method === 'POST' && url.pathname === '/api/account/wallet/transfer') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    if (!['recipient@example.test', 'new-recipient@example.test'].includes(body.recipient)) return send(404, {});
    if (walletTransfers.has(body.requestId)) return send(201, { ok: true });
    const amount = BigInt(body.amount);
    if (amount > walletBalance) return send(400, { code: 'INSUFFICIENT_BALANCE' });
    walletBalance -= amount;
    if (body.recipient === 'new-recipient@example.test') {
      walletReservations.set(body.requestId, { requestId: body.requestId, email: body.recipient, amountToman: body.amount,
        expiresAt: new Date(Date.now() + 14 * 86400000).toISOString(), claimedAt: null, refundedAt: null });
      return send(201, { ok: true, pending: true });
    }
    walletTransfers.set(body.requestId, { id: body.requestId, direction: 'sent', amountToman: body.amount, createdAt: new Date().toISOString() });
    return send(201, { ok: true });
  }
  if (request.method === 'POST' && /^\/api\/account\/wallet\/pending\/[^/]+\/cancel$/.test(url.pathname)) {
    const row = walletReservations.get(url.pathname.split('/').at(-2));
    if (!row || row.refundedAt) return send(409, {});
    row.refundedAt = new Date().toISOString();
    walletBalance += BigInt(row.amountToman);
    return send(201, { ok: true });
  }
  if (request.method === 'GET' && url.pathname === '/api/account') return send(200, {
    profile: { ...user, preferredLocale: localizationSession ? accountLocale : 'fa-IR', emailNotificationsEnabled: true },
    payments: [], purchases: [], sessions: accountSessions.length,
  });
  if (request.method === 'POST' && url.pathname === '/api/account/preferences') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    accountLocale = JSON.parse(raw).locale;
    return send(201, { ok: true });
  }
  if (request.method === 'GET' && url.pathname === '/api/account/sessions') return send(200, { items: accountSessions });
  if (request.method === 'POST' && url.pathname === '/api/account/sessions/' + accountSessions[1]?.id + '/revoke') {
    accountSessions.pop();
    return send(201, { ok: true });
  }
  if (request.method === 'GET' && ['/api/calendar', '/api/calendar/agenda'].includes(url.pathname)) {
    const from = Date.parse(url.searchParams.get('from'));
    const until = Date.parse(url.searchParams.get('until'));
    const entries = [
      { id: '955856d5-3adb-4b93-97d9-85a03ab73886', kind: 'REMINDER', title: 'یادآوری نیلوفر', occasion: 'BIRTHDAY',
        at: '2026-12-07T21:15:00.000Z', status: 'SCHEDULED' },
      { id: '7d1bb3f4-865d-4046-831e-0094f9fa8286', kind: 'DELIVERY', title: 'جشن پاییزی', occasion: 'OTHER',
        at: '2026-12-09T12:00:00.000Z', status: 'SENT' },
      { id: '1d4a2899-83eb-45bc-bb30-de3ebfbcd4ce', kind: 'REMINDER', title: 'سالگرد بهمن', occasion: 'ANNIVERSARY',
        at: '2027-02-01T12:00:00.000Z', status: 'SCHEDULED' },
    ];
    const all = [...entries, ...calendarReminders.values()].sort((a, b) => a.at.localeCompare(b.at));
    if (url.pathname.endsWith('/agenda')) return send(200, { items: all, nextCursor: null });
    if (!Number.isFinite(from) || !Number.isFinite(until) || from >= until) return send(400, {});
    const items = all.filter(item => item.status !== 'CANCELLED' && Date.parse(item.at) >= from && Date.parse(item.at) < until);
    return send(200, { items, truncated: false });
  }
  if (request.method === 'GET' && url.pathname === '/api/reminders/attachments') {
    return send(200, { items: [
      { id: '955856d5-3adb-4b93-97d9-85a03ab73886', title: 'کارت تولد آزمایشی', slug: 'card-fixture', displayMode: 'CARD' },
      { id: '7d1bb3f4-865d-4046-831e-0094f9fa8286', title: 'برد خاطرات آزمایشی', slug: 'board-fixture', displayMode: 'BOARD' },
    ] });
  }
  if (request.method === 'POST' && /^\/api\/reminders(?:\/[^/]+)?$/.test(url.pathname)) {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    const id = body.requestId ?? url.pathname.split('/').at(-1);
    const existing = calendarReminders.get(id);
    if (!body.requestId && (!existing || existing.updatedAt !== body.version)) return send(409, {});
    if (body.action !== 'cancel' && !body.remindAt.endsWith('T06:10:00.000Z')) return send(400, {});
    const item = body.action === 'cancel' ? { ...existing, status: 'CANCELLED' } : {
      id, kind: 'REMINDER', title: body.recipientName, occasion: body.occasion, at: body.remindAt, status: 'SCHEDULED',
      recipientEmail: body.recipientEmail, recipientMessage: body.recipientMessage,
      attachedCelebrationId: body.attachedCelebrationId || null,
      customAlerts: Array.isArray(body.alerts), alerts: body.alerts,
      annualDay: body.annual ? 1 : null,
    };
    item.updatedAt = new Date().toISOString();
    if (body.gift && (body.gift.recipient !== 'recipient@example.test' || body.gift.amount !== '25000')) return send(400, {});
    calendarReminders.set(id, item);
    return send(201, item);
  }
  if (request.method === 'GET' && url.pathname === '/api/notifications') {
    return send(200, { items: notificationFixture, unread: notificationFixture.filter(item => !item.readAt).length, nextCursor: null });
  }
  if (request.method === 'GET' && url.pathname === '/api/notifications/unread') {
    return send(200, { unread: notificationFixture.filter(item => !item.readAt).length });
  }
  if (request.method === 'POST' && url.pathname === '/api/notifications/read-all') {
    for (const item of notificationFixture) item.readAt ??= '2026-12-08T11:00:00.000Z';
    return send(201, { count: 1 });
  }
  if (request.method === 'POST' && url.pathname.startsWith('/api/notifications/') && url.pathname.endsWith('/read')) {
    const item = notificationFixture.find(row => row.id === url.pathname.split('/').at(-2));
    if (!item) return send(404, {});
    item.readAt ??= '2026-12-08T11:00:00.000Z';
    return send(201, { ok: true });
  }
  const adminDate = '2026-12-08T11:00:00.000Z';
  const adminUser = { id: '60e2a565-6422-4e16-ba33-b995e38d8afc', displayName: 'سارا احمدی', email: 'sara@example.test' };
  const adminCelebration = { id: '2472096a-ee21-4410-9f48-af2542446830', title: 'جشن تولد', slug: 'admin-fixture' };
  const adminRecord = { id: '0c7d91e5-3803-4f90-bd35-7396d366fc9e', createdAt: adminDate };
  const adminPage = items => send(200, { items, hasMore: false });
  if (request.method === 'GET' && url.pathname === '/api/admin/templates') return adminPage([
    { id: adminRecord.id, name: 'جشن تولد', slug: 'birthday', kind: 'CARD', access: 'FREE', status: 'PUBLISHED',
      design: { cardTheme: 'TAZHIB' }, updatedAt: adminDate, sortOrder: 1, occasionCategory: { slug: 'birthday' } },
  ]);
  if (request.method === 'GET' && url.pathname === '/api/admin/media') return send(200, {
    items: [{ ...adminRecord, originalName: 'birthday.webp', contentType: 'image/webp', sizeBytes: '52821',
      status: 'READY', owner: adminUser, previewUrl: '/card-photos/birthday-board-thumb.webp' }],
    hasMore: false, counts: { total: 1, images: 1, ready: 1 },
  });
  if (request.method === 'GET' && url.pathname === '/api/admin/gifts/suggestions') return send(200, { counts: { active: 1, hidden: 0 }, hasMore: false, items: url.searchParams.get('removed') === 'true' ? [] : [
    { ...adminRecord, title: 'کتاب', description: 'هدیهٔ پیشنهادی برای جشن', author: adminUser, celebration: adminCelebration, votes: [], removedAt: null },
  ] });
  if (request.method === 'GET' && url.pathname === '/api/admin/notifications') return send(200, {
    items: [{ ...adminRecord, type: 'REMINDER', preview: { title: 'یادآوری مناسبت', body: 'زمان یادآوری مناسبت رسیده است.' }, user: adminUser, readAt: null }],
    hasMore: false, counts: { total: 1, unread: 1, read: 0, hidden: 0 },
  });
  if (request.method === 'GET' && url.pathname === '/api/admin/invitations') return send(200, {
    items: [{ ...adminRecord, invitedEmail: 'guest@example.test', invitedBy: adminUser, celebration: adminCelebration, acceptedAt: adminDate, revokedAt: null }],
    hasMore: false, counts: { total: 1, accepted: 1, pending: 0, revoked: 0 },
  });
  if (request.method === 'GET' && url.pathname === '/api/admin/audit-logs') return adminPage([
    { ...adminRecord, action: 'REPORT_STATUS_CHANGED', actor: adminUser, targetType: 'ModerationReport',
      targetId: adminRecord.id, metadata: { previous: 'PENDING', status: 'UNDER_REVIEW' } },
  ]);
  if (request.method === 'GET' && url.pathname === '/api/admin/system-settings') return send(200, { publicRegistration: true });
  if (request.method === 'GET' && url.pathname === '/api/admin/access') return send(200, { allowed: true });
  if (request.method === 'GET' && url.pathname === '/api/admin/stats') {
    const start = '2026-12-01T00:00:00.000Z';
    return send(200, {
      period: { start, end: '2026-12-08T00:00:00.000Z' },
      activity: [1, 0, 2, 1, 3, 1, 2].map((users, index) => ({
        from: new Date(Date.parse(start) + index * 86400000).toISOString(),
        users, celebrations: index % 2,
      })),
      users: { total: 15, new: 10, blocked: 1 }, celebrations: { total: 4, new: 3, suspended: 0 },
      finances: { contributions: 1, payments: 1, paymentAmount: '1000', paidTotals: [{ amount: '1000', currency: 'IRR' }], refunds: 0, pendingRefunds: 0 },
      content: { reports: 1, pendingReports: 1, notifications: 0, media: 0 },
    });
  }
  if (request.method === 'GET' && url.pathname === '/api/admin/catalog') {
    return send(200, { assets: [{ category: 'sticker', id: 'heart', label: 'قلب', active: catalogStickerActive }], occasions: [] });
  }
  if (request.method === 'POST' && url.pathname === '/api/admin/catalog/assets') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    catalogStickerActive = JSON.parse(raw).active;
    return send(201, { ok: true });
  }
  if (request.method === 'GET' && url.pathname === '/api/design-assets') {
    return send(200, { categories: catalogStickerActive ? {} : { sticker: [] } });
  }
  if (request.method === 'GET' && url.pathname === '/api/admin/users') return send(200, {
    items: [{ ...adminUser, createdAt: adminDate, deletedAt: null, blockedAt: null }],
    hasMore: false, counts: { total: 1, active: 1, blocked: 0, deleted: 0 },
  });
  if (request.method === 'GET' && url.pathname === '/api/admin/celebrations') return send(200, { items: [{
    id: '60e2a565-6422-4e16-ba33-b995e38d8afc', slug: 'admin-fixture', title: 'Admin fixture', status: 'ACTIVE', archivedAt: null, suspendedAt: null,
    host: adminUser.displayName, cardTheme: 'TAZHIB', createdAt: adminDate, currency: 'IRR', goalAmount: '15000', collected: '3000',
  }], hasMore: false });
  if (request.method === 'GET' && url.pathname === '/api/admin/reports') return send(200, {
    items: url.searchParams.get('type') === 'SPAM' ? [{
      id: '0c7d91e5-3803-4f90-bd35-7396d366fc9e', type: 'SPAM', status: 'PENDING', details: 'Fixture report',
      createdAt: '2026-12-08T11:00:00.000Z', reviewedAt: null, reviewer: null, resolutionNote: null, message: { body: 'Reported message' },
    }] : [], hasMore: false,
  });
  if (request.method === 'GET' && url.pathname === '/api/admin/transactions') return send(200, { amounts: [{ status: 'SUCCEEDED', amount: '1000', currency: 'IRR' }], items: [{
    id: '3d829563-5ee2-4cb7-b353-0fb1f1809920', type: 'CAPTURE', provider: 'SIMULATED', createdAt: '2026-12-08T11:00:00.000Z',
    payment: { id: 'fixture-payment', amount: '1000', currency: 'IRR', status: 'SUCCEEDED', contribution: { celebration: { title: 'Admin fixture' } } },
  }], hasMore: false });
  if (request.method === 'GET' && url.pathname === '/api/admin/plans') return send(200, { items: [{
    id: '3a6dd8aa-9671-48fd-9494-46ce801799c6', slug: 'premium', name: 'Premium fixture', price: '200', currency: 'IRR', status: 'ACTIVE',
    updatedAt: '2026-12-08T11:00:00.000Z',
  }], hasMore: false });
  if (request.method === 'GET' && url.pathname === '/api/admin/refunds') {
    const preview = url.searchParams.has('status') ? refunds.filter(row => row.status === url.searchParams.get('status')) : refunds;
    const items = url.searchParams.get('q') === 'fixture-preview' ? [{
      ...adminRecord, paymentId: 'fixture-payment', amount: '2000', currency: 'IRR', status: 'REQUESTED',
      reason: 'درخواست نمونه برای بررسی چیدمان', processedAt: null, celebrationTitle: adminCelebration.title,
    }] : preview;
    return send(200, { items, nextCursor: null, counts: { REQUESTED: items.filter(row => row.status === 'REQUESTED').length } });
  }
  if (request.method === 'POST' && /^\/api\/admin\/refunds\/[\da-f-]+\/decision$/.test(url.pathname)) {
    if (request.headers['x-gift-admin-action'] !== '1') return send(403, {});
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    const refund = refunds.find(item => item.id === url.pathname.split('/').at(-2));
    if (!refund || !body.confirmed || !['approve', 'reject'].includes(body.action)) return send(400, {});
    if (refund.status !== 'REQUESTED') return send(409, {});
    refund.status = body.action === 'approve' ? 'SUCCEEDED' : 'CANCELLED';
    refund.processedAt = '2026-12-08T11:00:00.000Z';
    return send(201, refund);
  }
  if (url.pathname === refundOrganizerPath + '/finances/refunds') {
    const payment = url.searchParams.get('payment');
    const reserved = refunds.filter(item => item.status !== 'CANCELLED').reduce((total, item) => total + Number(item.amount), 0);
    if (request.method === 'GET') return send(200, { canRequest: true,
      payment: payment ? { id: paidFixtureId, amount: '12000', available: String(12000 - reserved), currency: 'IRR' } : null,
      items: refunds, nextCursor: null,
    });
    if (request.method === 'POST') {
      let raw = '';
      for await (const chunk of request) raw += chunk;
      const { requestId, amount, reason, paymentId } = JSON.parse(raw);
      if (!/^[\da-f-]{36}$/i.test(requestId) || !/^[1-9]\d*$/.test(amount) || !reason || paymentId !== paidFixtureId) return send(400, {});
      const existing = refunds.find(item => item.id === requestId);
      if (existing) return send(201, existing);
      if (Number(amount) > 12000 - reserved) return send(409, {});
      const row = { id: requestId, paymentId, amount, reason, status: 'REQUESTED', currency: 'IRR',
        celebrationTitle: 'جشن مالی', createdAt: '2026-12-08T10:00:00.000Z', processedAt: null };
      refunds.unshift(row);
      return send(201, row);
    }
  }
  if (request.method === 'GET' && url.pathname === pollOrganizerPath) return send(200, {
    ...management, slug: 'poll-fixture', archivedAt: null, status: 'ACTIVE', visibility: 'UNLISTED', managementRole: 'OWNER',
  });
  if (request.method === 'GET' && [pollOrganizerPath + '/finances', refundOrganizerPath + '/finances'].includes(url.pathname)) {
    const capture = { id: '955856d5-3adb-4b93-97d9-85a03ab73886', paymentId: paidFixtureId,
      type: 'CAPTURE', amount: '12000', currency: 'IRR', createdAt: '2026-12-08T10:00:00.000Z', refundable: true };
    const refund = { ...capture, id: '7d1bb3f4-865d-4046-831e-0094f9fa8286', type: 'REFUND', amount: '-2000', refundable: false };
    const after = url.searchParams.get('after');
    return send(200, { title: 'جشن مالی', currency: 'IRR', goal: '25000', gross: '12000', refunded: '2000', net: '10000',
      pending: '2500', canRequestRefund: true, items: after ? [capture] : [refund, capture], nextCursor: after ? null : refund.id });
  }
  if (request.method === 'GET' && url.pathname === organizerGiftPath) return send(200, {
    open: pollOpen, selectedGift: pollGift, canChoose: true, voteCount: pollEntries.reduce((count, item) => count + item.votes, 0),
    items: pollEntries, nextCursor: null,
  });
  if (request.method === 'POST' && [organizerGiftPath + '/state', organizerGiftPath + '/select'].includes(url.pathname)) {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    if (url.pathname.endsWith('/state')) {
      if (typeof body.open !== 'boolean' || (body.open && pollGift)) return send(409, {});
      pollOpen = body.open;
      return send(201, { open: pollOpen });
    }
    const option = pollEntries.find(item => item.id === body.suggestionId);
    if (pollOpen || !option || (pollGift && pollGift.id !== option.id)) return send(409, {});
    pollGift = option;
    return send(201, { selectedGift: pollGift });
  }
  if (request.method === 'DELETE' && url.pathname.startsWith('/api/celebrations/poll-fixture/gift/suggestions/')) {
    const index = pollEntries.findIndex(item => item.id === url.pathname.split('/').at(-1));
    if (index < 0 || pollEntries[index].id === pollGift?.id) return send(404, {});
    pollEntries.splice(index, 1);
    return send(200, { ok: true });
  }
  const giftPath = `/api/celebrations/${giftSlug}/gift`;
  if (url.pathname === giftPath + '/vote') {
    if (request.method === 'GET') return send(200, { open: true, suggestionId: giftVote, selectedGift: null });
    if (request.method === 'DELETE') {
      giftVote = null;
      return send(200, { suggestionId: null });
    }
    if (request.method === 'POST') {
      let raw = '';
      for await (const chunk of request) raw += chunk;
      const { suggestionId } = JSON.parse(raw);
      if (!giftSuggestions.some(item => item.id === suggestionId)) return send(404, {});
      if (giftVote && giftVote !== suggestionId) return send(409, {});
      giftVote = suggestionId;
      return send(201, { suggestionId });
    }
  }
  if (url.pathname === giftPath + '/suggestions') {
    if (request.method === 'GET') return send(200, { items: giftSuggestions, nextCursor: null });
    if (request.method === 'POST') {
      let raw = '';
      for await (const chunk of request) raw += chunk;
      const { title, description, requestId } = JSON.parse(raw);
      if (!title || !/^[\da-f-]{36}$/i.test(requestId)) return send(400, {});
      const existing = giftSuggestions.find(item => item.id === requestId);
      if (existing) return send(201, existing);
      const suggestion = { id: requestId, title, description, mine: true };
      giftSuggestions.push(suggestion);
      return send(201, suggestion);
    }
  }
  if (url.pathname.startsWith(giftPath + '/suggestions/')) {
    const index = giftSuggestions.findIndex(item => item.id === url.pathname.split('/').at(-1));
    if (index < 0) return send(404, {});
    if (request.method === 'GET') return send(200, giftSuggestions[index]);
    if (!giftSuggestions[index].mine) return send(404, {});
    if (request.method === 'DELETE') {
      giftSuggestions.splice(index, 1);
      return send(200, { ok: true });
    }
    if (request.method === 'PATCH') {
      let raw = '';
      for await (const chunk of request) raw += chunk;
      const { title, description } = JSON.parse(raw);
      if (title !== undefined) giftSuggestions[index].title = title;
      if (description !== undefined) giftSuggestions[index].description = description;
      return send(200, giftSuggestions[index]);
    }
  }
  const publicationFixture = url.pathname.match(/^\/api\/owner\/celebrations\/(publication-(?:card|board))(\/design-publication)?$/);
  if (publicationFixture) {
    const fixture = publicationFixtures.get(publicationFixture[1]);
    if (request.method === 'GET' && !publicationFixture[2]) {
      return send(200, { ...fixture.celebration, beneficiary: null, managementRole: 'OWNER', recipientPreview: { messagePage } });
    }
    const design = { kind: fixture.celebration.displayMode, document: fixture.document };
    if (request.method === 'GET') return send(200, { version: 1, publishedVersion: fixture.publishedDesign ? 1 : null, design });
    if (request.method === 'POST' && publicationFixture[2]) {
      let raw = '';
      for await (const chunk of request) raw += chunk;
      const { kind, version, visibility } = JSON.parse(raw);
      if (kind !== design.kind || version !== 1 || visibility !== 'UNLISTED') return send(409, {});
      fixture.celebration.status = 'ACTIVE';
      fixture.celebration.visibility = visibility;
      fixture.publishedDesign = design;
      return send(201, { version });
    }
  }
  if (request.method === 'GET' && url.pathname === boardEditorPath) return send(200, {
    slug: 'board-editor-fixture', title: 'جشن بازنشستگی', description: 'خاطره‌های همکاران',
    beneficiary: null, status: 'DRAFT', displayMode: 'BOARD', managementRole: 'OWNER',
  });
  if (request.method === 'GET' && url.pathname === boardEditorPath + '/board') return send(200, boardEditorDocument);
  if (request.method === 'POST' && url.pathname === boardEditorPath + '/board/edit') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    if (body.version !== boardEditorDocument.version) return send(409, { message: 'نسخهٔ برد تغییر کرده است.' });
    if (body.command?.action !== 'save' || !Array.isArray(body.command.document?.posts)) return send(400, {});
    boardEditorDocument.version++;
    boardEditorDocument.document = body.command.document;
    return send(201, boardEditorDocument);
  }
  if (request.method === 'GET' && url.pathname === editorPath) return send(200, {
    slug: 'editor-fixture', title: 'جشنِ امروز', description: 'یک کارت برای تبریک و قدردانی',
    beneficiary: { displayName: 'بهار' }, status: 'DRAFT', displayMode: 'CARD', cardTheme: 'TAZHIB',
  });
  if (request.method === 'GET' && url.pathname === editorPath + '/card') return send(200, editorDocument);
  if (request.method === 'GET' && url.pathname.startsWith(editorPath + '/card/media/')) {
    const asset = uploads.get(url.pathname.split('/').at(-1));
    if (!asset?.ready) return send(404, {});
    response.writeHead(200, { 'Content-Type': asset.contentType });
    response.end(asset.bytes);
    return;
  }
  if (request.method === 'POST' && url.pathname === editorPath + '/card/edit') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    if (body.version !== editorDocument.version) return send(409, { message: 'نسخهٔ کارت تغییر کرده است.' });
    if (body.command?.action !== 'save' || !body.command.document?.pages?.length) return send(400, {});
    if (JSON.stringify(body.command.document).includes('نسخهٔ نخست خودکار')) {
      await new Promise(resolve => setTimeout(resolve, 600));
    }
    editorDocument.version++;
    editorDocument.document = body.command.document;
    return send(201, { version: editorDocument.version, document: editorDocument.document });
  }
  if (request.method === 'GET' && url.pathname === organizerPath + '/media') {
    return send(200, { title: 'جشن آزمایشی', status: 'ACTIVE', items: attached ? [{ id: fixtureAsset }] : [], nextCursor: null });
  }
  if (request.method === 'POST' && url.pathname === organizerPath + '/media/' + fixtureAsset + '/detach') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    if (!JSON.parse(raw).confirmed) return send(400, {});
    attached = false;
    return send(201, { ok: true });
  }
  if (request.method === 'GET' && url.pathname === organizerPath + '/share-links') {
    return send(200, { canCreate: true, links: shareLink ? [shareLink] : [] });
  }
  if (request.method === 'POST' && url.pathname === organizerPath + '/share-links') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    shareLink = { id: JSON.parse(raw).requestId, createdAt: new Date().toISOString(), expiresAt: '2035-01-01T00:00:00.000Z', revokedAt: null };
    return send(201, { link: shareLink, token: inviteToken });
  }
  if (request.method === 'POST' && shareLink && url.pathname === organizerPath + '/share-links/' + shareLink.id + '/revoke') {
    shareLink.revokedAt = new Date().toISOString();
    return send(201, { ok: true });
  }
  if (request.method === 'GET' && url.pathname === organizerPath + '/activity') {
    return send(200, { title: 'جشن آزمایشی', events: [{ id: 'creation', type: 'CREATED', at: organizerMessage.createdAt }] });
  }
  if (request.method === 'GET' && url.pathname === organizerPath + '/analytics') {
    return send(200, { title: 'جشن آزمایشی', participants: 1, currency: 'IRR', contributions: [], messages: [] });
  }
  if (request.method === 'GET' && url.pathname === organizerPath + '/settings') {
    return send(200, { title: 'جشن آزمایشی', status: 'ACTIVE', settings });
  }
  if (request.method === 'POST' && url.pathname === organizerPath + '/settings') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    settings = JSON.parse(raw);
    return send(201, { ok: true });
  }
  if (request.method === 'GET' && url.pathname === organizerPath + '/moderation') {
    return send(200, { title: 'جشن آزمایشی', status: 'ACTIVE', items: [{ ...organizerMessage, body: organizerMessage.removedByHostAt ? null : organizerMessage.body }], nextCursor: null });
  }
  if (request.method === 'POST' && url.pathname === organizerPath + '/moderation/' + organizerMessage.id) {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    if (body.action === 'hide') organizerMessage.hiddenByHost = true;
    else if (body.action === 'restore') organizerMessage.hiddenByHost = false;
    else if (body.action === 'pin') organizerMessage.pinnedAt = new Date().toISOString();
    else if (body.action === 'remove' && body.confirmed) organizerMessage.removedByHostAt = new Date().toISOString();
    else return send(400, {});
    return send(201, { ok: true });
  }
  if (request.method === 'GET' && url.pathname === organizerPath + '/contributions') {
    return send(200, { title: 'جشن آزمایشی', currency: 'IRR', nextCursor: null, items: [{
      id: organizerMessage.id, author: 'ناشناس', type: 'FINANCIAL', status: 'CONFIRMED', amount: '12000', createdAt: organizerMessage.createdAt,
    }] });
  }
  if (request.method === 'GET' && url.pathname === organizerPath + '/participants') {
    return send(200, { title: 'جشن آزمایشی', status: 'ACTIVE', owner: true, participants: [{ id: user.id, displayName: user.displayName, role: 'OWNER' }] });
  }
  if (request.method === 'GET' && url.pathname === organizerPath + '/team') return send(200, { coAdmins: [] });
  if (request.method === 'GET' && url.pathname === organizerPath + '/invitations') return send(200, { invitations: [], status: 'ACTIVE' });
  if (request.method === 'POST' && url.pathname === organizerPath + '/invitations') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    return body.email === 'invitee@example.test' && body.requestId
      ? send(201, { token: inviteToken, delivered: true }) : send(400, {});
  }
  const managedPath = '/api/owner/celebrations/managed-fixture';
  if (request.method === 'GET' && url.pathname === managedPath) return send(200, management);
  if (request.method === 'GET' && url.pathname === managedPath + '/checkout') return send(200, { purchase: null });
  if (request.method === 'GET' && url.pathname === managedPath + '/messages' &&
    url.searchParams.get('audience') === 'recipient' && url.searchParams.get('cursor') === 'recipient-next') {
    return send(200, { items: [{ id: 'recipient-two', author: 'سارا', body: 'Second recipient message' }], nextCursor: null });
  }
  if (request.method === 'POST' && [managedPath + '/close', managedPath + '/archive'].includes(url.pathname)) {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    if (JSON.parse(raw).confirmed !== true) return send(400, {});
    management.status = 'CLOSED';
    management.visibility = 'PRIVATE';
    if (url.pathname.endsWith('/archive')) management.archivedAt = '2026-12-07T10:00:00.000Z';
    return send(201, { ok: true });
  }
  if (request.method === 'GET' && url.pathname === '/api/media') {
    return send(200, { items: [...uploads.values()].filter(item => item.ready).map(item => ({
      id: item.requestId, originalName: item.originalName, createdAt: '2026-12-07T00:00:00.000Z',
    })), nextCursor: null });
  }
  if (request.method === 'POST' && url.pathname === '/api/media/upload-request') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const asset = JSON.parse(raw);
    uploads.set(asset.requestId, asset);
    return send(201, { id: asset.requestId, uploadUrl: `http://127.0.0.1:4382/api/mock-upload/${asset.requestId}`,
      headers: { 'Content-Type': asset.contentType, 'x-amz-checksum-sha256': Buffer.from(asset.checksumSha256, 'hex').toString('base64') } });
  }
  if (request.method === 'POST' && url.pathname === `/api/media/${assetId}/complete`) {
    const asset = uploads.get(assetId);
    if (!asset?.bytes) return send(400, {});
    asset.ready = true;
    return send(201, { id: assetId, status: 'READY' });
  }
  if (request.method === 'GET' && url.pathname === `/api/media/${assetId}/image` && uploads.get(assetId)?.ready) {
    const asset = uploads.get(assetId);
    response.writeHead(200, { 'Content-Type': asset.contentType });
    response.end(asset.bytes);
    return;
  }
  if (request.method === 'POST' && url.pathname === '/api/reports') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    return body.slug === 'card-fixture' && body.contributionId === note.id && body.type === 'SPAM' &&
      typeof body.requestId === 'string' ? send(201, { ok: true }) : send(400, {});
  }
  if (request.method === 'POST' && ['/api/invitations/accept', '/api/invitations/decline'].includes(url.pathname)) {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    return JSON.parse(raw).token === inviteToken ? send(200, { ok: true }) : send(404, {});
  }
  if (url.pathname === '/api/auth/me') return send(200, { user });
  if (request.method === 'GET' && url.pathname === '/api/owner/celebrations') {
    const item = { slug: 'managed-fixture', title: 'جشن نمونه برای بررسی داشبورد', status: 'DRAFT',
      occasion: 'BIRTHDAY', visibility: 'PRIVATE', managementRole: 'OWNER', displayMode: 'CARD',
      cardTheme: 'TAZHIB', contributionCount: 0, collected: null, currency: 'IRR' };
    const q = url.searchParams.get('q');
    const status = url.searchParams.get('status');
    return send(200, { items: (!q || item.title.includes(q)) && (!status || item.status === status) ? [item] : [], hasMore: false });
  }
  if (url.pathname === '/api/owner/celebrations/finalisation/quote') {
    const code = url.searchParams.get('plan');
    return send(200, { quote: { code, amount: code === 'PREMIUM' ? '10000' : '0', currency: 'IRR' } });
  }
  return send(404, {});
}).listen(4382, '127.0.0.1');
