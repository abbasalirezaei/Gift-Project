const { expect, test } = require('@playwright/test');

test('the organizer moderates gift proposals, controls the poll and confirms the final gift', async ({ context, page, baseURL }, testInfo) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/dashboard/manage/poll-fixture');
  await page.getByRole('link', { name: 'پیشنهادهای هدیه', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'پیشنهادهای هدیه' })).toBeVisible();
  const screenshot = { fullPage: true, style: 'nextjs-portal { display: none !important; }' };
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('gift-desktop.png') });
  const unwanted = page.getByRole('listitem').filter({ hasText: 'مجموعهٔ شعر' });
  await unwanted.getByRole('button', { name: 'حذف پیشنهاد', exact: true }).click();
  await expect(page.getByText('مجموعهٔ شعر', { exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: /رأی‌گیری/ }).click();
  await expect(page.getByRole('heading', { name: 'نتایج رأی‌گیری' })).toBeVisible();
  await page.getByRole('button', { name: 'باز کردن رأی‌گیری' }).click();
  await expect(page.getByText('رأی‌گیری باز است.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'بستن رأی‌گیری' }).click();
  await expect(page.getByText('رأی‌گیری بسته است.', { exact: true })).toBeVisible();
  await page.getByText('انتخاب هدیهٔ نهایی', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'انتخاب جعبهٔ موسیقی را تأیید می‌کنم' }).check();
  await page.getByRole('button', { name: 'تأیید انتخاب نهایی' }).click();
  await expect(page.getByRole('heading', { name: 'هدیهٔ نهایی' })).toBeVisible();
  await expect(page.getByText('جعبهٔ موسیقی', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'باز کردن رأی‌گیری' })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('votes-mobile.png') });
});
