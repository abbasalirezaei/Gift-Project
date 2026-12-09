const { expect, test } = require('@playwright/test');

test('the admin can unlist a sticker from the card editor and restore it', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/admin?tab=catalog');
  await page.locator('summary').getByText('استیکرها', { exact: true }).click();
  await page.getByRole('button', { name: 'غیرفعال‌کردن' }).click();
  await expect(page.getByText('تغییر ذخیره شد.')).toBeVisible();
  await page.goto('/dashboard/design/editor-fixture/card');
  await expect(page.getByRole('heading', { name: 'ویرایشگر کارت' })).toBeVisible();
  await expect(page.getByRole('button', { name: /افزودن استیکر/ })).toHaveCount(0);
  await page.goto('/admin?tab=catalog');
  await page.locator('summary').getByText('استیکرها', { exact: true }).click();
  await page.getByRole('button', { name: 'فعال‌کردن', exact: true }).click();
  await expect(page.getByText('تغییر ذخیره شد.')).toBeVisible();
  await page.goto('/dashboard/design/editor-fixture/card');
  await expect(page.getByRole('button', { name: /افزودن استیکر/ }).first()).toBeVisible();
});
