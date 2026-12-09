const { expect, test } = require('@playwright/test');

const publicRoutes = [
  '/', '/about', '/blog', '/contact', '/enterprise', '/faq', '/gifts', '/help',
  '/how-it-works', '/pricing', '/privacy', '/terms', '/cards', '/cards/birthday',
  '/celebrations/card-fixture', '/login', '/login/reset', '/register',
  ...['message', 'sign', 'wall', 'media', 'thank-you'].map(section => '/c/card-fixture/' + section),
  '/c/checkout-fixture/contribute',
  '/receive?token=' + 'p'.repeat(43), '/share/invalid',
];

const signedInRoutes = [
  '/c/gift-fixture/gift/suggest', '/c/gift-fixture/vote',
  '/account', '/settings', '/me/media', '/create', '/dashboard', '/dashboard/calendar',
  '/dashboard/notifications', '/dashboard/design/editor-fixture',
  '/dashboard/design/editor-fixture/card', '/dashboard/design/board-editor-fixture/board',
  '/dashboard/preview/publication-card', '/invite/' + 'b'.repeat(43),
  '/dashboard/manage/managed-fixture',
  ...['activity', 'analytics', 'contributions', 'invite', 'media', 'messages', 'participants', 'settings', 'share']
    .map(section => '/dashboard/manage/organize-fixture/' + section),
  ...['finances', 'gift', 'votes'].map(section => '/dashboard/manage/poll-fixture/' + section),
  '/dashboard/manage/refund-fixture/finances/refunds', '/admin', '/admin/refunds',
  ...['users', 'reports', 'templates', 'celebrations', 'transactions', 'plans'].map(tab => '/admin?tab=' + tab),
];

const visualEvidence = new Map([
  ['/', 'public-home'],
  ['/login', 'login'],
  ['/dashboard', 'dashboard'],
  ['/dashboard/manage/managed-fixture', 'management'],
  ['/admin', 'admin'],
]);

async function captureLayout(page, route, testInfo) {
  const name = visualEvidence.get(route);
  if (!name) return;
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 900 });
    const path = testInfo.outputPath(name + '-' + width + '.png');
    await page.screenshot({
      path, caret: 'initial', style: 'nextjs-portal { display: none !important; }',
    });
    await testInfo.attach(name + ' at ' + width + 'px', { path, contentType: 'image/png' });
  }
}

async function checkLayout(page, route) {
  await expect.soft(page.getByRole('main'), route).toHaveCount(1, { timeout: 1500 });
  await expect.soft(page.getByRole('heading', { level: 1 }), route).toHaveCount(1, { timeout: 1500 });
  const headings = await page.getByRole('main').getByRole('heading').evaluateAll(elements =>
    elements.map(element => Number(element.getAttribute('aria-level') ?? element.tagName.slice(1))),
  );
  expect.soft(headings.filter((level, index) => index > 0 && level > headings[index - 1] + 1), route).toEqual([]);
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
      message: route + ' at ' + width + 'px', soft: true, timeout: 1500,
    }).toBeLessThanOrEqual(width);
  }
}

for (const locale of ['fa-IR', 'en-US']) {
  test('route layouts at desktop, tablet and mobile widths in ' + locale, async ({ page, context, baseURL }, testInfo) => {
    test.setTimeout(240_000);
    await context.addCookies([{ name: 'gift_locale', value: locale, url: baseURL }]);

    for (const route of publicRoutes) {
      const response = await page.goto(route);
      if (route === '/share/invalid') {
        expect.soft([200, 404], route).toContain(response.status());
        await expect(page.getByRole('heading', { level: 1, name: /در دسترس نیست|link is unavailable/ })).toBeVisible();
      } else {
        expect.soft(response.status(), route).toBe(200);
      }
      expect.soft(new URL(page.url()).pathname, route).toBe(route.split('?')[0]);
      await test.step(route, async () => checkLayout(page, route));
      await captureLayout(page, route, testInfo);
    }

    const english = locale === 'en-US';
    await page.goto('/c/checkout-fixture/contribute');
    await page.getByLabel(english ? 'Contribution amount' : 'مبلغ مشارکت', { exact: true }).fill('4200');
    await page.getByRole('button', { name: english ? 'Continue to test payment' : 'ادامه به پرداخت آزمایشی' }).click();
    await expect(page).toHaveURL(/\/checkout\?payment=/);
    await checkLayout(page, '/c/checkout-fixture/checkout');
    await page.getByRole('button', { name: english ? 'Simulate successful payment' : 'شبیه‌سازی پرداخت موفق' }).click();
    await expect(page).toHaveURL(/\/payment\/result\?payment=/);
    await checkLayout(page, '/c/checkout-fixture/payment/result');

    await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
    for (const route of signedInRoutes) {
      const response = await page.goto(route);
      expect.soft(response.status(), route).toBe(200);
      expect.soft(new URL(page.url()).pathname, route).toBe(route.split('?')[0]);
      await test.step(route, async () => checkLayout(page, route));
      await captureLayout(page, route, testInfo);
    }
  });
}
