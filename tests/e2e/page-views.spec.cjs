const { expect, test } = require('@playwright/test');

test('public page loads emit fresh visit IDs and reuse a per-celebration browser ID', async ({ context, page, browser, baseURL }) => {
  const destination = '/api/celebrations/card-fixture/views';
  await context.route('**' + destination, route => route.fulfill({
    status: 204, headers: { 'Access-Control-Allow-Origin': baseURL },
  }));
  const capture = tab => tab.waitForRequest(request => request.method() === 'POST' && request.url().endsWith(destination));
  const firstRequest = capture(page);
  await page.goto('/celebrations/card-fixture');
  const first = (await firstRequest).postDataJSON();
  const secondRequest = capture(page);
  await page.reload();
  const second = (await secondRequest).postDataJSON();
  expect(first.viewId).not.toBe(second.viewId);
  expect(first.visitorId).toBe(second.visitorId);
  expect(first.visitorId).toBeTruthy();

  const separate = await browser.newContext();
  try {
    await separate.route('**' + destination, route => route.fulfill({
      status: 204, headers: { 'Access-Control-Allow-Origin': baseURL },
    }));
    const anotherPage = await separate.newPage();
    const thirdRequest = capture(anotherPage);
    await anotherPage.goto(baseURL + '/celebrations/card-fixture');
    expect((await thirdRequest).postDataJSON().visitorId).not.toBe(first.visitorId);
  } finally { await separate.close(); }
});
