const assert = require('node:assert/strict');
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const test = require('node:test');

assert.equal(new URL(process.env.DATABASE_URL).pathname, '/gift_stage_b');
assert.equal(process.env.REDIS_HOST, '127.0.0.1');
assert.ok(Number(process.env.REDIS_PORT) > 1024 && Number(process.env.REDIS_PORT) !== 6379);

const { createApiApp } = require('../dist/main');
const { prisma } = require('../dist/db');
const { enqueueDueDeliveries, startDeliveryWorker } = require('../dist/scheduled-delivery-worker');
const { notificationsQueue } = require('../dist/background-queue');
const { enqueueDueReminders } = require('../dist/reminder-worker');
const { enqueueDueEmail } = require('../dist/notification-email');

test('scheduled delivery is scoped to the owner and only the current job can mark it sent', async t => {
  const app = await createApiApp();
  const worker = startDeliveryWorker();
  t.after(async () => { await worker.close(); await app.close(); await prisma.$disconnect(); });
  await app.listen(0, '127.0.0.1');
  await worker.waitUntilReady();
  const slug = `delivery-${randomUUID()}`;
  const credentials = await Promise.all(['OWNER', 'CO_ADMIN'].map(async role => {
    const user = await prisma.user.create({ data: { displayName: role } });
    const token = randomBytes(32).toString('base64url');
    await prisma.authSession.create({ data: { userId: user.id, expiresAt: new Date(Date.now() + 120_000),
      tokenHash: createHash('sha256').update(token).digest('hex') } });
    return { token, userId: user.id, role };
  }));
  const [owner, coAdmin] = credentials;
  const inbox = `reminder-${randomUUID()}@example.test`;
  await prisma.user.update({ where: { id: owner.userId }, data: { email: inbox } });
  if (process.env.GIFT_TEST_MAILPIT_ORIGIN) {
    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = process.env.GIFT_TEST_SMTP_PORT;
    process.env.SMTP_SECURE = 'false';
    process.env.SMTP_FROM = 'test@example.test';
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASSWORD;
  }
  const celebration = await prisma.celebration.create({
    data: { slug, title: 'جشن تحویل آزمایشی', occasion: 'OTHER', currency: 'IRR', status: 'ACTIVE',
      members: { create: credentials.map(({ userId, role }) => ({ userId, role })) } },
  });
  const url = `${await app.getUrl()}/api/owner/celebrations/${slug}/delivery`;
  async function send(expected, member, body) {
    const response = await fetch(url, { method: body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', ...(member ? { cookie: `gift_session=${member.token}` } : {}) },
      body: body && JSON.stringify(body) });
    assert.equal(response.status, expected);
    return response.json();
  }
  await send(401);
  await send(404, coAdmin);
  const first = { action: 'schedule', previous: null, requestId: randomUUID(), scheduledFor: new Date(Date.now() + 60_000).toISOString() };
  const scheduled = await send(201, owner, first);
  assert.equal(scheduled.delivery.status, 'SCHEDULED');
  assert.deepEqual(await send(201, owner, first), scheduled);
  const issue = (member, body = {}) => fetch(url + '/recipient', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: `gift_session=${member.token}` }, body: JSON.stringify(body),
  });
  const readRecipient = token => fetch(`${url.split('/api/')[0]}/api/recipient/${token}`);
  assert.equal((await issue(coAdmin)).status, 404);
  const { token } = await (await issue(owner)).json();
  assert.match(token, /^[\w-]{43}$/);
  const preDelivery = await readRecipient(token);
  assert.match(preDelivery.headers.get('cache-control'), /no-store/);
  assert.equal((await preDelivery.json()).status, 'SCHEDULED');
  assert.equal((await readRecipient(token + '/content')).status, 404);
  assert.equal((await readRecipient(token + '/gallery')).status, 404);
  const thank = (capability, text) => fetch(`${url.split('/api/')[0]}/api/recipient/${capability}/thanks`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }),
  });
  assert.equal((await thank(token, 'ممنون')).status, 404);
  const { token: replacement } = await (await issue(owner)).json();
  assert.equal((await readRecipient(token)).status, 404);
  const second = { ...first, requestId: randomUUID(), previous: first.requestId, scheduledFor: new Date(Date.now() + 90_000).toISOString() };
  await send(201, owner, second);
  await send(409, owner, { action: 'cancel', previous: first.requestId, requestId: randomUUID() });
  const cancelled = { action: 'cancel', previous: second.requestId, requestId: randomUUID() };
  await send(201, owner, cancelled);
  assert.equal((await send(200, owner)).delivery.status, 'CANCELLED');
  assert.equal((await readRecipient(replacement)).status, 404);
  const record = await prisma.scheduledDelivery.findUniqueOrThrow({ where: { celebrationId: celebration.id } });
  const obsolete = await notificationsQueue.add('celebration-delivery', { id: record.id, idempotencyKey: second.requestId });
  const retryUntil = async check => {
    for (let attempt = 0; attempt < 60; attempt++) {
      if (await check()) return;
      await delay(100);
    }
    assert.fail('Delivery worker did not settle the job');
  };
  await retryUntil(async () => await obsolete.isCompleted());
  assert.equal((await send(200, owner)).delivery.status, 'CANCELLED');
  const immediate = { action: 'send', previous: cancelled.requestId, requestId: randomUUID() };
  await send(201, owner, immediate);
  await enqueueDueDeliveries();
  await retryUntil(async () => (await send(200, owner)).delivery.status === 'SENT');
  assert.ok((await send(200, owner)).delivery.deliveredAt);
  const { token: sentToken } = await (await issue(owner)).json();
  assert.equal((await (await readRecipient(sentToken)).json()).status, 'SENT');
  await prisma.celebration.update({ where: { id: celebration.id }, data: { visibility: 'PRIVATE' } });
  const content = await readRecipient(sentToken + '/content');
  assert.equal(content.status, 200);
  assert.equal((await content.json()).title, 'جشن تحویل آزمایشی');
  const [cover, hidden] = await Promise.all(['cover', 'hidden'].map(kind => prisma.mediaAsset.create({ data: {
    ownerId: owner.userId, storageProvider: 'S3', storageKey: `delivery-test/${kind}/${randomUUID()}`,
    status: 'READY', contentType: 'image/png', sizeBytes: 64n,
  } })));
  await prisma.celebration.update({ where: { id: celebration.id }, data: { coverId: cover.id } });
  await prisma.contribution.create({ data: { celebrationId: celebration.id, type: 'MESSAGE_ONLY', status: 'CONFIRMED',
    message: { create: { body: 'خصوصی', visibility: 'PRIVATE_TO_HOST', mediaId: hidden.id } },
  } });
  assert.deepEqual((await (await readRecipient(sentToken + '/gallery')).json()).items, [{ id: cover.id }]);
  assert.equal((await readRecipient(sentToken + '/media/' + hidden.id)).status, 404);
  assert.equal((await thank(sentToken, 'ممنون از همراهی شما')).status, 201);
  assert.equal((await thank(sentToken, 'ممنون از همراهی شما')).status, 201);
  assert.equal((await thank(sentToken, 'ویرایش بعدی')).status, 409);
  const thanksUrl = `${url.split('/api/')[0]}/api/celebrations/${slug}/thanks`;
  assert.equal((await (await fetch(thanksUrl)).json()).text, null);
  await prisma.contribution.create({ data: { celebrationId: celebration.id, userId: coAdmin.userId, type: 'MESSAGE_ONLY', status: 'CONFIRMED' } });
  assert.equal((await (await fetch(thanksUrl, { headers: { cookie: `gift_session=${coAdmin.token}` } })).json()).text, 'ممنون از همراهی شما');
  assert.equal((await (await issue(owner, { revoke: true })).json()).token, null);
  assert.equal((await readRecipient(sentToken)).status, 404);
  assert.equal((await readRecipient(sentToken + '/content')).status, 404);
  assert.equal((await prisma.scheduledDelivery.findUniqueOrThrow({ where: { id: record.id } })).attempts, 1);
  await send(409, owner, { action: 'cancel', previous: immediate.requestId, requestId: randomUUID() });
  const reminders = `${url.split('/api/')[0]}/api/reminders`;
  const writeReminder = (member, body, id) => fetch(reminders + (id ? '/' + id : ''), {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: `gift_session=${member.token}` }, body: JSON.stringify(body),
  });
  const requestId = randomUUID();
  const reminder = { requestId, celebrationSlug: slug, recipientName: 'بهار', occasion: 'BIRTHDAY',
    remindAt: new Date(Date.now() + 60_000).toISOString() };
  const created = await (await writeReminder(owner, reminder)).json();
  assert.equal(created.id, requestId);
  assert.equal((await (await writeReminder(owner, reminder)).json()).id, created.id);
  assert.equal((await writeReminder(coAdmin, { action: 'cancel', version: created.updatedAt }, created.id)).status, 404);
  assert.equal((await writeReminder(owner, { ...reminder, action: 'edit', version: created.updatedAt, recipientName: 'نیلوفر' }, created.id)).status, 201);
  assert.equal((await writeReminder(owner, { action: 'cancel', version: created.updatedAt }, created.id)).status, 409);
  const due = new Date(Date.now() - 5000);
  await prisma.occasionReminder.update({ where: { id: requestId }, data: { remindAt: due } });
  await enqueueDueReminders();
  await retryUntil(async () => !!await prisma.notification.findUnique({ where: { id: requestId } }));
  await enqueueDueReminders();
  assert.equal((await prisma.occasionReminder.findUniqueOrThrow({ where: { id: requestId } })).status, 'SENT');
  const reminderNote = await prisma.notification.findUniqueOrThrow({ where: { id: requestId } });
  assert.equal(reminderNote.userId, owner.userId);
  assert.equal(reminderNote.payload.recipientName, 'نیلوفر');
  const notifications = `${url.split('/api/')[0]}/api/notifications`;
  const notificationCall = (member, suffix = '', method = 'GET') => fetch(notifications + suffix, {
    method, headers: { cookie: `gift_session=${member.token}` },
  });
  assert.equal((await (await notificationCall(owner)).json()).unread, 2);
  assert.equal((await notificationCall(coAdmin, `/${requestId}/read`, 'POST')).status, 404);
  assert.equal((await notificationCall(owner, `/${requestId}/read`, 'POST')).status, 201);
  assert.equal((await (await notificationCall(owner)).json()).unread, 1);
  assert.equal((await notificationCall(owner, '/read-all', 'POST')).status, 201);
  assert.equal((await (await notificationCall(owner)).json()).unread, 0);
  if (process.env.GIFT_TEST_MAILPIT_ORIGIN) {
    await enqueueDueEmail();
    await retryUntil(async () => (await prisma.notificationDelivery.findFirst({ where: { notificationId: requestId } }))?.status === 'SENT');
    const mail = await (await fetch(process.env.GIFT_TEST_MAILPIT_ORIGIN + '/api/v1/messages')).json();
    assert.ok(mail.messages.some(item => item.To.some(to => to.Address === inbox) && item.Subject === 'یادآوری مناسبت'));
  }
  const suppressed = await prisma.notification.create({ data: { userId: owner.userId, type: 'GENERAL',
    payload: {}, deliveries: { create: { channel: 'EMAIL' } } } });
  await prisma.user.update({ where: { id: owner.userId }, data: { emailNotificationsEnabled: false } });
  await enqueueDueEmail();
  await retryUntil(async () => (await prisma.notificationDelivery.findFirst({ where: { notificationId: suppressed.id } }))?.status === 'SKIPPED');
  assert.equal((await prisma.notificationDelivery.findFirstOrThrow({ where: { notificationId: suppressed.id } })).lastError, 'email-disabled');
  assert.equal((await (await notificationCall(owner)).json()).unread, 1);
  const calendar = `${url.split('/api/')[0]}/api/calendar`;
  const query = new URLSearchParams({ from: new Date(+due - 1000).toISOString(),
    until: new Date(Date.now() + 60_000).toISOString() });
  assert.equal((await fetch(calendar + '?' + query)).status, 401);
  const ownerEvents = await (await fetch(calendar + '?' + query, { headers: { cookie: `gift_session=${owner.token}` } })).json();
  assert.ok(ownerEvents.items.some(item => item.id === requestId && item.kind === 'REMINDER'));
  assert.ok(ownerEvents.items.some(item => item.id === record.id && item.kind === 'DELIVERY'));
  const coAdminEvents = await (await fetch(calendar + '?' + query, { headers: { cookie: `gift_session=${coAdmin.token}` } })).json();
  assert.ok(coAdminEvents.items.some(item => item.id === record.id));
  assert.ok(coAdminEvents.items.every(item => item.id !== requestId));
  assert.equal((await fetch(calendar + '?from=2026-02-31T00:00:00Z&until=2026-03-10T00:00:00Z',
    { headers: { cookie: `gift_session=${owner.token}` } })).status, 400);
});
