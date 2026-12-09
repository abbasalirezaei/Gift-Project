const { expect, test } = require('@playwright/test');

test('dashboard keeps the primary action visible and supports filters on mobile', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/dashboard');
  const row = page.locator('.dashboard-celebrations > li');
  await expect(row.getByRole('link', { name: 'مدیریت جشن', exact: true })).toBeVisible();
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await row.getByText('گزینه‌های جشن', { exact: true }).click();
  await expect(row.getByRole('link', { name: 'ویرایش طرح', exact: true })).toBeVisible();
  await page.locator('select[name="status"]').selectOption('ACTIVE');
  await page.getByRole('button', { name: 'جست‌وجو', exact: true }).click();
  await expect(page.getByText('جشنی با این مشخصات پیدا نشد.')).toBeVisible();
});
