const { createServer } = require('node:http');

const user = {
  id: '955856d5-3adb-4b93-97d9-85a03ab73886',
  email: 'browser@example.test',
  displayName: 'حساب آزمون',
};
const token = 'a'.repeat(43);
const inviteToken = 'b'.repeat(43);

createServer(async (request, response) => {
  response.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:3382');
  response.setHeader('Access-Control-Allow-Credentials', 'true');
  response.setHeader('Access-Control-Allow-Headers', 'content-type');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  const send = (status, data) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(data));
  };
  const url = new URL(request.url, 'http://127.0.0.1');
  if (request.method === 'OPTIONS' || url.pathname === '/api/health') {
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
  if (request.method === 'GET' && url.pathname === '/api/celebrations/by-slug/card-fixture') {
    return send(200, {
      slug: 'card-fixture', title: 'جشن آزمون', displayMode: 'CARD',
      acceptsMessages: true, memberMessages: true, allowsAnonymous: true, allowsPrivate: true,
    });
  }
  if (request.method === 'POST' && url.pathname === '/api/celebrations/card-fixture/messages') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw);
    const valid = body.visibility === 'PRIVATE_TO_HOST' && typeof body.requestId === 'string' &&
      ((body.kind === 'MESSAGE' && body.anonymous && body.name === null && body.color === 'teal' && body.text.includes('🎉')) ||
       (body.kind === 'SIGNATURE' && body.name === 'مریم' && !body.anonymous));
    return valid ? send(201, { ok: true }) : send(400, {});
  }
  if (request.headers.cookie !== `gift_session=${token}`) return send(401, {});
  if (request.method === 'POST' && url.pathname === '/api/invitations/accept') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    return JSON.parse(raw).token === inviteToken ? send(200, { ok: true }) : send(404, {});
  }
  if (url.pathname === '/api/auth/me') return send(200, { user });
  if (url.pathname === '/api/owner/celebrations/finalisation/quote') {
    const code = url.searchParams.get('plan');
    return send(200, { quote: { code, amount: code === 'PREMIUM' ? '10000' : '0', currency: 'IRR' } });
  }
  return send(404, {});
}).listen(4382, '127.0.0.1');
