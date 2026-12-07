const { expect, test } = require('@playwright/test');

test('the owner sees the overview, closes the celebration and then archives it', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/dashboard/manage/managed-fixture');
  const overview = page.getByRole('region', { name: 'نمای کلی' });
  await expect(overview.getByText('مشارکت تأییدشده', { exact: true })).toBeVisible();
  await expect(overview.locator('time[datetime="2026-12-01T10:00:00.000Z"]')).toBeVisible();
  await page.locator('summary').getByText('بستن جشن', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'بستن جشن را تأیید می‌کنم' }).check();
  await page.getByRole('button', { name: 'بستن جشن', exact: true }).click();
  await expect(page.getByText(/بسته‌شده · خصوصی/)).toBeVisible();
  await expect(overview.getByRole('link', { name: 'مشاهدهٔ صفحهٔ عمومی' })).toHaveCount(0);
  await page.locator('summary').getByText('بایگانی جشن', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'بستن و بایگانی جشن را تأیید می‌کنم' }).check();
  await page.getByRole('button', { name: 'بایگانی جشن', exact: true }).click();
  await expect(page.getByText(/بایگانی‌شده · خصوصی/)).toBeVisible();
  await expect(overview.getByText('زمان بایگانی')).toBeVisible();
});
