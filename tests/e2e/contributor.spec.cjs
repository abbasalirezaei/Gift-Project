const { expect, test } = require('@playwright/test');

test('a guest previews and submits an anonymous private message', async ({ page }) => {
  await page.goto('/c/card-fixture/message');
  await page.getByRole('checkbox', { name: 'ثبت ناشناس' }).check();
  await expect(page.getByLabel('نام شما')).toHaveCount(0);
  await page.getByLabel('متن پیام').fill('تبریک');
  await page.getByRole('button', { name: '🎉', exact: true }).click();
  await page.getByRole('combobox', { name: /رنگ پیام/ }).selectOption('teal');
  await page.getByRole('combobox', { name: 'قلم پیام' }).selectOption('nazanin');
  await expect(page.getByLabel('متن پیام')).toHaveCSS('font-family', /B Nazanin/);
  await expect(page.getByRole('figure').getByText('تبریک🎉', { exact: true })).toHaveCSS('font-family', /B Nazanin/);
  expect(await page.evaluate(async () => (await document.fonts.load('16px "B Nazanin"', 'تبریک')).length)).toBe(1);
  await expect(page.getByRole('figure').getByText('تبریک🎉', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'ثبت پیام تبریک' }).click();
  await expect(page).toHaveURL(/\/thank-you\?kind=message$/);
  await expect(page.getByText('پیام تبریک شما ثبت شد.')).toBeVisible();
});

test('a guest signs a card without an optional note', async ({ page, context, baseURL }) => {
  await page.goto('/c/card-fixture/sign');
  await page.getByLabel('نام امضاکننده').fill('مریم');
  await page.getByRole('button', { name: 'ثبت امضا', exact: true }).click();
  await expect(page).toHaveURL(/\/thank-you\?kind=signature$/);
  await expect(page.getByText('امضای شما ثبت شد.')).toBeVisible();
  await context.addCookies([{ name: 'gift_locale', value: 'en-US', url: baseURL }]);
  await page.goto('/c/card-fixture/sign');
  await expect(page.getByRole('main')).toHaveAttribute('dir', 'ltr');
  await page.getByLabel("Signer's name").fill('مریم');
  await page.getByRole('button', { name: 'Submit signature' }).click();
  await expect(page.getByText('Your signature was saved.')).toBeVisible();
});

test('a participant can open a card and board and report a public wall message', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/c/board-fixture');
  await expect(page.getByRole('region', { name: 'نمای برد' })).toBeVisible();
  await page.goto('/c/card-fixture');
  await expect(page.getByRole('region', { name: 'نمای کارت' })).toBeVisible();
  await page.getByRole('link', { name: 'دیوار پیام‌ها' }).click();
  await expect(page.getByText('ناشناس', { exact: true })).toBeVisible();
  await page.getByText('گزارش این پیام', { exact: true }).click();
  await page.getByRole('combobox', { name: /دلیل گزارش/ }).selectOption('SPAM');
  await page.getByRole('button', { name: 'ارسال گزارش' }).click();
  await expect(page.getByText('گزارش برای بررسی ثبت شد.')).toBeVisible();
});
