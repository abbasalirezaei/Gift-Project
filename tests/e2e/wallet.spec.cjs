const { expect, test } = require('@playwright/test');

test('a calendar user sends a gift and sees the new wallet balance', async ({ context, page, baseURL }, testInfo) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/dashboard/calendar');
  await page.getByRole('link', { name: 'هدیهٔ سریع از کیف پول' }).click();
  const wallet = page.getByRole('region', { name: 'کیف پول' });
  await expect(wallet.getByText('۱۰۰٬۰۰۰ تومان')).toBeVisible();
  await wallet.getByText('ارسال هدیه از کیف پول', { exact: true }).click();
  await wallet.getByLabel('ایمیل یا شمارهٔ ثبت‌شدهٔ گیرنده').fill('recipient@example.test');
  await wallet.getByLabel('مبلغ به تومان').fill('۲۵۰۰۰');
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await wallet.screenshot({ path: testInfo.outputPath(`wallet-${width}.png`), caret: 'initial' });
  }
  await wallet.getByRole('checkbox').check();
  await wallet.getByRole('button', { name: 'انتقال هدیه' }).click();
  await expect(wallet.getByRole('status')).toHaveText('هدیه به کیف پول گیرنده واریز شد.');
  await expect(wallet.getByText('۷۵٬۰۰۰ تومان')).toBeVisible();
  await expect(wallet.getByRole('listitem').getByText('۲۵٬۰۰۰ تومان')).toBeVisible();
  const disclosure = wallet.getByText('ارسال هدیه از کیف پول', { exact: true });
  if (!(await wallet.getByLabel('مبلغ به تومان').isVisible())) await disclosure.click();
  await wallet.getByLabel('ایمیل یا شمارهٔ ثبت‌شدهٔ گیرنده').fill('new-recipient@example.test');
  await wallet.getByLabel('مبلغ به تومان').fill('۱۰۰۰۰');
  await wallet.getByRole('checkbox').check();
  await wallet.getByRole('button', { name: 'انتقال هدیه' }).click();
  await expect(wallet.getByText('در انتظار دریافت')).toBeVisible();
  await expect(wallet.getByText('۶۵٬۰۰۰ تومان')).toBeVisible();
  await wallet.getByRole('button', { name: 'لغو و بازگشت مبلغ' }).click();
  await expect(wallet.getByText('برگشت داده شد')).toBeVisible();
  await expect(wallet.getByText('۷۵٬۰۰۰ تومان')).toBeVisible();
});
