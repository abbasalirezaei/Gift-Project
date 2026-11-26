// Run against local development servers with Mailpit SMTP configured.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const api = 'http://127.0.0.1:4000/api';
const mail = 'http://127.0.0.1:8025/api/v1';
const email = `signup-qa-${randomUUID()}@example.test`;
const password = randomBytes(24).toString('base64url');
const displayName = 'آزمایش ثبت‌نام';

function post(path, body, cookie) {
  return fetch(api + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(cookie && { cookie }) },
    body: JSON.stringify(body),
  });
}

const pending = await post('/auth/register/request', { email, password, displayName });
assert.ok(pending.ok, `registration request returned ${pending.status}`);
const { registrationId } = await pending.json();
assert.ok(registrationId);
assert.equal((await post('/auth/password/login', { email, password })).ok, false);

let code;
for (let i = 0; i < 15 && !code; i++) {
  const search = await fetch(mail + '/search?query=' + encodeURIComponent('to:' + email));
  const message = (await search.json()).messages?.[0];
  if (message) {
    const detail = await (await fetch(mail + '/message/' + message.ID)).json();
    code = detail.Text.match(/\b[0-9]{6}\b/)?.[0];
  }
  if (!code) await delay(500);
}
assert.ok(code, 'verification email missing from local Mailpit');
const verification = { email, registrationId, code };
assert.ok((await post('/auth/register/verify', verification)).ok);
assert.equal((await post('/auth/register/verify', verification)).ok, false);
assert.equal((await post('/auth/password/login', { email, password: 'incorrect-password' })).ok, false);
const login = await post('/auth/password/login', { email, password });
assert.ok(login.ok);
const cookie = login.headers.get('set-cookie')?.split(';')[0];
assert.ok(cookie);
const identity = await (await fetch(api + '/auth/me', { headers: { cookie } })).json();
assert.equal(identity.user.displayName, displayName);
assert.equal(identity.user.email, email);
assert.equal((await fetch(api + '/admin/users', { headers: { cookie } })).status, 403);
assert.ok((await post('/account/profile', { displayName: 'نام تازه' }, cookie)).ok);
assert.equal((await (await fetch(api + '/auth/me', { headers: { cookie } })).json()).user.displayName, 'نام تازه');
assert.ok((await post('/auth/logout', {}, cookie)).ok);
assert.equal((await fetch(api + '/auth/me', { headers: { cookie } })).status, 401);
console.log('Passed registration, email verification, single-use code, password sign-in and logout.');
