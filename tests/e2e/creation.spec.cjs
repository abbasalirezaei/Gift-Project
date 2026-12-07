const { expect, test } = require('@playwright/test');

test('password login reports a failure and resumes the intended wizard', async ({ page }) => {
  await page.goto('/create');
  await expect(page).toHaveURL(/\/login\?create=1/);
  await page.locator('#account-email').fill('browser@example.test');
  await page.locator('#account-password').fill('incorrect-password');
  await page.getByRole('button', { name: 'ورود', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'ایمیل یا رمز عبور صحیح نیست.' })).toBeVisible();

  await page.locator('#account-password').fill('fixture-password');
  await page.getByRole('button', { name: 'ورود', exact: true }).click();
  await expect(page).toHaveURL(/\/create(?:\?|$)/);
  await expect(page.getByRole('heading', { name: 'طراحی کارت' })).toBeVisible();
});

test('creation wizard validates input and restores a draft after reload', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/create');
  await page.getByRole('button', { name: 'ادامه', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'عنوان کارت را وارد کنید.' })).toBeVisible();
  await page.getByLabel('عنوان کارت').fill('جشن آزمون');
  await page.getByRole('combobox', { name: /مناسبت/ }).selectOption('BIRTHDAY');
  await page.getByRole('button', { name: 'ادامه', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'تنظیمات', exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'تنظیمات', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'مرحلهٔ قبل' }).click();
  await expect(page.getByLabel('عنوان کارت')).toHaveValue('جشن آزمون');
  await page.getByRole('button', { name: 'ادامه', exact: true }).click();
  await page.getByRole('button', { name: 'ادامه', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'مرور و ذخیره' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ایجاد کارت', exact: true })).toBeEnabled();
});
