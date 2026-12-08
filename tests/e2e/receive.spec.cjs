const { expect, test } = require('@playwright/test');

test('a recipient sees the countdown only while scheduled and opens a delivered envelope', async ({ page }, testInfo) => {
  const screenshot = { fullPage: true, style: 'nextjs-portal { display: none !important; }' };
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/receive?token=' + 'p'.repeat(43));
  await expect(page.getByRole('heading', { name: 'هدیه‌ای برای شما' })).toBeVisible();
  await expect(page.getByLabel('زمان باقی‌مانده تا تحویل')).toBeVisible();
  await expect(page.getByRole('button', { name: 'باز کردن پاکت' })).toHaveCount(0);
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('receive-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/receive?token=' + 's'.repeat(43));
  await expect(page.getByRole('button', { name: 'باز کردن پاکت' })).toBeVisible();
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('receive-mobile.png') });
  await page.getByRole('button', { name: 'باز کردن پاکت' }).click();
  await expect(page.getByRole('heading', { name: 'هدیه آماده است' })).toBeVisible();
  await expect(page.getByText('تبریک روی کارت', { exact: true })).toBeVisible();
  await expect(page.getByText('یادگاری گروهی', { exact: true })).toBeVisible();
  const gallery = page.getByRole('region', { name: 'گالری خاطرات' });
  await expect(gallery.getByRole('img')).toHaveCount(1);
  await gallery.getByRole('button', { name: 'تصاویر بیشتر' }).click();
  await expect(gallery.getByRole('img')).toHaveCount(2);
  await page.getByLabel('پیام تشکر', { exact: true }).fill('از همه ممنونم');
  await page.getByRole('button', { name: 'ثبت پیام تشکر' }).click();
  await expect(page.getByText('از همه ممنونم', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.goto('/receive?token=invalid');
  await expect(page.getByText('این پیوند در دسترس نیست')).toBeVisible();
});

test('opening a delivered board shows its published posts', async ({ page }) => {
  await page.goto('/receive?token=' + 'b'.repeat(43));
  await expect(page.getByText('اولین خاطره', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'باز کردن پاکت' }).click();
  await expect(page.getByText('اولین خاطره', { exact: true })).toBeVisible();
});

test('the recipient interface follows the saved browser language', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_locale', value: 'en-US', url: baseURL }]);
  await page.goto('/receive?token=' + 'p'.repeat(43));
  await expect(page.getByRole('region', { name: 'Time until delivery' })).toBeVisible();
  await expect(page.getByRole('main')).toHaveAttribute('dir', 'ltr');
  await page.goto('/receive?token=' + 's'.repeat(43));
  await page.getByRole('button', { name: 'Open envelope' }).click();
  await expect(page.getByRole('heading', { name: 'Your gift is ready' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Memory gallery' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save thank-you message' })).toBeVisible();
  await expect(page.getByText('تبریک روی کارت', { exact: true })).toBeVisible();
});
