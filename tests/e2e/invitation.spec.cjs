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
