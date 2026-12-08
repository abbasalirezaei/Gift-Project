const { expect, test } = require('@playwright/test');

test('an organizer requests a simulated refund and an admin records a confirmed decision', async ({ context, page, baseURL }, testInfo) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/dashboard/manage/refund-fixture/finances');
  await page.getByRole('link', { name: 'درخواست بازپرداخت', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'بازپرداخت‌های جشن' })).toBeVisible();
  await page.getByLabel('مبلغ بازپرداخت').fill('۲۰۰۰');
  await page.getByLabel('دلیل درخواست').fill('بازپرداخت آزمایشی مرورگر');
  const screenshot = { fullPage: true, style: 'nextjs-portal { display: none !important; }' };
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('refund-organizer.png') });
  await page.getByRole('button', { name: 'ثبت درخواست بازپرداخت' }).click();
  await expect(page.getByText('درخواست بازپرداخت ثبت شد.', { exact: true })).toBeVisible();
  await expect(page.getByText('در انتظار بررسی', { exact: true })).toBeVisible();
  const organizerPage = page.url();
  await page.goto('/admin');
  await page.getByRole('link', { name: 'بازپرداخت‌ها', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'رسیدگی به بازپرداخت‌ها' })).toBeVisible();
  await expect(page.getByText('بازپرداخت آزمایشی مرورگر', { exact: false })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('refund-admin-mobile.png') });
  await page.getByRole('checkbox', { name: 'تصمیم را تأیید می‌کنم' }).check();
  await page.getByRole('button', { name: 'تأیید بازپرداخت', exact: true }).click();
  await expect(page.getByText('تصمیم ثبت شد.', { exact: true })).toBeVisible();
  await page.goto(organizerPage);
  await expect(page.getByText('بازپرداخت شد', { exact: true })).toBeVisible();
});
