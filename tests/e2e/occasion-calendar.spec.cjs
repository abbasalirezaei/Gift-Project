const { expect, test } = require('@playwright/test');

test('a calendar shows the Persian month and lets the user navigate to an empty month', async ({ context, page, baseURL }, testInfo) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/dashboard/calendar?date=2026-12-08');
  await expect(page.getByRole('heading', { name: 'تقویم مناسبت‌ها' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'برنامهٔ این ماه' })).toBeVisible();
  await expect(page.getByText('یادآوری نیلوفر', { exact: true }).last()).toBeVisible();
  await expect(page.getByText('جشن پاییزی', { exact: true }).last()).toBeVisible();
  await expect(page.getByText(/آذر/).first()).toBeVisible();
  const options = { fullPage: true, style: 'nextjs-portal { display: none !important; }' };
  await page.screenshot({ ...options, path: testInfo.outputPath('calendar-desktop.png') });
  await page.setViewportSize({ width: 768, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ ...options, path: testInfo.outputPath('calendar-mobile.png') });
  await page.getByRole('link', { name: 'ماه قبل' }).click();
  await expect(page.getByText('در این ماه برنامه‌ای ثبت نشده است.', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'ماه بعد' }).click();
  await expect(page.getByText('یادآوری نیلوفر', { exact: true }).last()).toBeVisible();
});
