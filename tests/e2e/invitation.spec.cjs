const { expect, test } = require('@playwright/test');

test('a recipient can sign in and accept an invitation', async ({ page }) => {
  const path = '/invite/' + 'b'.repeat(43);
  await page.goto(path);
  await page.locator('#account-email').fill('browser@example.test');
  await page.locator('#account-password').fill('fixture-password');
  await page.getByRole('button', { name: 'ورود', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(path + '$'));
  await page.getByRole('button', { name: 'پذیرش دعوت', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'دعوت‌نامه را پذیرفتید.' })).toBeVisible();
});

test('a signed-in recipient can decline an invitation', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/invite/' + 'b'.repeat(43));
  await page.getByRole('button', { name: 'رد دعوت', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'دعوت‌نامه را رد کردید.' })).toBeVisible();
});

test('unavailable invitation and share links offer recovery on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto('/invite/invalid');
  await expect(page.getByText(/از میزبان بخواهید دعوت تازه‌ای/)).toBeVisible();
  await page.goto('/share/invalid');
  await expect(page.getByRole('heading', { name: 'پیوند جشن در دسترس نیست' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'بازگشت به صفحهٔ اصلی' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
