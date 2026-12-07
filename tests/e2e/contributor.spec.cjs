const { expect, test } = require('@playwright/test');

test('a guest previews and submits an anonymous private message', async ({ page }) => {
  await page.goto('/c/card-fixture/message');
  await page.getByRole('checkbox', { name: 'ثبت ناشناس' }).check();
  await expect(page.getByLabel('نام شما')).toHaveCount(0);
  await page.getByLabel('متن پیام').fill('تبریک');
  await page.getByRole('button', { name: '🎉', exact: true }).click();
  await page.getByRole('combobox', { name: /رنگ پیام/ }).selectOption('teal');
  await expect(page.getByRole('figure').getByText('تبریک🎉', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'ثبت پیام تبریک' }).click();
  await expect(page.getByText('پیام تبریک شما ثبت شد.')).toBeVisible();
});

test('a guest signs a card without an optional note', async ({ page }) => {
  await page.goto('/c/card-fixture/sign');
  await page.getByLabel('نام امضاکننده').fill('مریم');
  await page.getByRole('button', { name: 'ثبت امضا', exact: true }).click();
  await expect(page.getByText('امضای شما ثبت شد.')).toBeVisible();
});
