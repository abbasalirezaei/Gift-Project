const { expect, test } = require('@playwright/test');

test('the organizer sees a financial summary and pages through monetary movements', async ({ context, page, baseURL }, testInfo) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/dashboard/manage/poll-fixture');
  await page.getByText('ابزارهای مدیریت جشن', { exact: true }).click();
  await page.getByRole('link', { name: 'خلاصهٔ مالی', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'خلاصهٔ مالی' })).toBeVisible();
  await page.getByText('ابزارهای مدیریت جشن', { exact: true }).click();
  await expect(page.getByRole('link', { name: 'خلاصهٔ مالی', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'دفتر تراکنش‌ها' })).toBeVisible();
  await expect(page.getByText('دریافتی خالص', { exact: true })).toBeVisible();
  const formatter = new Intl.NumberFormat('fa-IR');
  await expect(page.getByText(new RegExp(formatter.format(10000)))).toBeVisible();
  await expect(page.getByText(new RegExp(formatter.format(-2000)))).toBeVisible();
  const screenshot = { fullPage: true, style: 'nextjs-portal { display: none !important; }' };
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('finances-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('finances-mobile.png') });
  await page.getByRole('link', { name: 'تراکنش‌های بعدی' }).click();
  await expect(page).toHaveURL(/\?after=/);
  await expect(page.getByText(new RegExp(formatter.format(-2000)))).toHaveCount(0);
  await page.getByRole('link', { name: 'صفحهٔ اول' }).click();
  await expect(page.getByText(new RegExp(formatter.format(-2000)))).toBeVisible();
});
