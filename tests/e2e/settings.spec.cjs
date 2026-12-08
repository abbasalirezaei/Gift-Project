const { expect, test } = require('@playwright/test');

test('settings exposes each account section and revokes another session only', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'l'.repeat(43), url: baseURL }]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/settings');
  for (const name of ['امنیت حساب', 'نشست‌های حساب', 'ترجیحات', 'حریم خصوصی', 'تاریخچهٔ خریدها و پرداخت‌ها', 'بستن حساب']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'بستن این نشست' }).click();
  await expect(page.getByText('نشست بسته شد.', { exact: true })).toBeVisible();
  await expect(page.getByText(/نشست فعلی/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'بستن این نشست' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByLabel('زبان رابط تنظیمات').selectOption('en-US');
  await page.getByRole('button', { name: 'ذخیرهٔ ترجیحات' }).click();
  await expect(page.getByRole('main')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('main')).toHaveAttribute('lang', 'en-US');
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'My celebrations' })).toBeVisible();
  await page.getByRole('link', { name: 'Notifications', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
  await page.goto('/dashboard/calendar');
  await expect(page.getByRole('heading', { name: 'Occasion calendar' })).toBeVisible();
  await context.clearCookies({ name: 'gift_session' });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to your account' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await context.addCookies([{ name: 'gift_session', value: 'l'.repeat(43), url: baseURL }]);
  await page.goto('/settings');
  await page.getByLabel('Settings language').selectOption('fa-IR');
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.getByRole('main')).toHaveAttribute('dir', 'rtl');
});
