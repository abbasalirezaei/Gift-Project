const assert = require('node:assert/strict');
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const test = require('node:test');

const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, '127.0.0.1');
assert.equal(database.pathname, '/gift_stage_b');
const mailpit = new URL(process.env.GIFT_TEST_MAILPIT_ORIGIN);
assert.equal(mailpit.hostname, '127.0.0.1');
assert.equal(process.env.SMTP_HOST, '127.0.0.1');

const { createApiApp } = require('../dist/main');
const { prisma } = require('../dist/db');

test('Stage B persists invitations, messages, and reports over HTTP and sends invitation mail', async (t) => {
  const app = await createApiApp();
  t.after(async () => { await app.close(); await prisma.$disconnect(); });
  await app.listen(0, '127.0.0.1');
  const api = await app.getUrl();
  const slug = `stage-b-${randomUUID()}`;
  const hash = value => createHash('sha256').update(value).digest('hex');
  async function account(displayName) {
    const user = await prisma.user.create({ data: {
      displayName, email: `${randomUUID()}@browser.example.test`, emailVerifiedAt: new Date(),
    } });
    const token = randomBytes(32).toString('base64url');
    await prisma.authSession.create({ data: { userId: user.id, tokenHash: hash(token), expiresAt: new Date(Date.now() + 60_000) } });
    return { ...user, token };
  }
  async function call(path, { user, body, status = 200 } = {}) {
    const response = await fetch(`${api}/api/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(user ? { cookie: `gift_session=${user.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    assert.equal(response.status, status, path);
    return response.json();
  }
  const owner = await account('میزبان');
  const recipient = await account('دعوت‌شده');
  const other = await account('کاربر دیگر');
  await prisma.celebration.create({ data: {
    slug, title: 'جشن آزمایشی', occasion: 'OTHER', currency: 'IRR', status: 'ACTIVE', visibility: 'UNLISTED',
    settings: { create: {} }, members: { create: { userId: owner.id, role: 'OWNER' } },
  } });
  const ownerPath = `owner/celebrations/${slug}/invitations`;
  const invitationId = randomUUID();
  const invite = await call(ownerPath, { user: owner, status: 201, body: { email: recipient.email, requestId: invitationId } });
  assert.equal(invite.delivered, true);
  assert.equal((await prisma.invitation.findUniqueOrThrow({ where: { id: invitationId } })).tokenHash, hash(invite.token));
  const inbox = await fetch(new URL('/api/v1/messages', mailpit)).then(response => response.json());
  assert.ok(inbox.messages.some(item => item.To.some(address => address.Address === recipient.email)));
  const repeated = await call(ownerPath, { user: owner, status: 201, body: { email: recipient.email, requestId: invitationId } });
  assert.equal(repeated.token, undefined);
  await call('invitations/accept', { user: other, status: 404, body: { token: invite.token } });
  const next = await call(`${ownerPath}/${invitationId}/resend`, { user: owner, status: 201, body: {} });
  assert.equal(next.delivered, true);
  await call('invitations/inspect', { status: 404, body: { token: invite.token } });
  await call('invitations/accept', { user: recipient, status: 201, body: { token: next.token } });
  assert.equal(await prisma.celebrationMember.count({ where: { userId: recipient.id, role: 'CO_ADMIN', celebration: { slug } } }), 1);
  for (const action of ['decline', 'revoke']) {
    const id = randomUUID();
    const created = await call(ownerPath, { user: owner, status: 201, body: { email: other.email, requestId: id } });
    await call(action === 'decline' ? 'invitations/decline' : `${ownerPath}/${id}/revoke`, {
      user: action === 'decline' ? other : owner, status: 201, body: { token: created.token },
    });
    await call('invitations/inspect', { status: 404, body: { token: created.token } });
  }
  const messageId = randomUUID();
  const message = { text: 'تبریک عمومی', anonymous: true, requestId: messageId, visibility: 'PUBLIC', color: 'teal' };
  await call(`celebrations/${slug}/messages`, { status: 201, body: message });
  await call(`celebrations/${slug}/messages`, { status: 201, body: message });
  const privateId = randomUUID();
  await call(`celebrations/${slug}/messages`, { status: 201, body: { name: 'امضا', kind: 'SIGNATURE', requestId: privateId } });
  const wall = await call(`celebrations/${slug}/wall`);
  assert.deepEqual(wall.items.map(item => [item.id, item.author, item.color]), [[messageId, 'ناشناس', 'teal']]);
  const reportId = randomUUID();
  const report = { slug, contributionId: messageId, type: 'SPAM', requestId: reportId };
  await call('reports', { user: other, status: 404, body: { ...report, contributionId: privateId } });
  await call('reports', { user: other, status: 201, body: report });
  assert.equal((await prisma.moderationReport.findUniqueOrThrow({ where: { id: reportId } })).reporterId, other.id);
});
