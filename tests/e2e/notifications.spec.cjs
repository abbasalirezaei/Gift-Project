const { expect, test } = require('@playwright/test');

test('an account can read one notification or the whole inbox', async ({ context, page, baseURL }, testInfo) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await Promise.all([page.waitForResponse('**/dashboard/notifications/unread'), page.goto('/dashboard')]);
  await expect(page.getByTitle('اعلان خوانده‌نشده', { exact: true })).toHaveText('۲');
  await page.route('**/dashboard/notifications/unread', route => route.fulfill({ json: { unread: 3 } }));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByTitle('اعلان خوانده‌نشده', { exact: true })).toHaveText('۳');
  await page.unroute('**/dashboard/notifications/unread');
  await page.goto('/dashboard/notifications');
  await expect(page.getByRole('heading', { name: 'اعلان‌ها', exact: true })).toBeVisible();
  await expect(page.getByText('۲ اعلان خوانده‌نشده', { exact: true })).toBeVisible();
  const options = { fullPage: true, style: 'nextjs-portal { display: none !important; }' };
  await page.screenshot({ ...options, path: testInfo.outputPath('notifications-desktop.png') });
  await page.getByRole('button', { name: 'خواندن اعلان', exact: true }).first().click();
  await expect(page.getByText('۱ اعلان خوانده‌نشده', { exact: true })).toBeVisible();
  await expect(page.getByText('اعلان خوانده شد.', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 768, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ ...options, path: testInfo.outputPath('notifications-mobile.png') });
  await page.getByRole('button', { name: 'خواندن همهٔ اعلان‌ها' }).click();
  await expect(page.getByText('همهٔ اعلان‌ها خوانده شدند.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'خواندن اعلان', exact: true })).toHaveCount(0);
});
