const { expect, test } = require('@playwright/test');

test('public navigation keeps a consistent shell and the mobile menu can be dismissed', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const primaryNav = page.getByRole('navigation', { name: 'ناوبری اصلی', exact: true });
  const menu = primaryNav.getByText('منو', { exact: true });
  await menu.click();
  await expect(primaryNav.getByRole('link', { name: 'طرح‌های کارت' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(primaryNav.getByRole('link', { name: 'طرح‌های کارت' })).toHaveCount(0);
  await menu.click();
  await primaryNav.getByRole('link', { name: 'طرح‌های کارت' }).click();
  await expect(page).toHaveURL(/\/cards$/);
  await expect(page.getByRole('navigation', { name: 'ناوبری اصلی', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'پیوندهای پایین صفحه' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
