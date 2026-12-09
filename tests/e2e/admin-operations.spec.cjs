const { expect, test } = require('@playwright/test');

test('admin can reach celebrations, filter reports and view financial tools', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/admin');
  await page.getByRole('link', { name: 'جشن‌ها', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Admin fixture' })).toBeVisible();
  await page.getByText('تعلیق جشن', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: /تغییر وضعیت جشن/ })).toBeVisible();
  await page.getByRole('link', { name: 'گزارش‌های محتوا' }).click();
  await page.locator('select[name="type"]').selectOption('SPAM');
  await page.getByRole('button', { name: 'اعمال فیلتر' }).click();
  await page.getByText('جزئیات و رسیدگی', { exact: true }).click();
  await expect(page.getByText('Reported message')).toBeVisible();
  await expect(page.getByLabel('یادداشت رسیدگی')).toBeVisible();
  await page.getByRole('link', { name: 'تراکنش‌ها' }).click();
  await expect(page.getByText('fixture-payment')).toBeVisible();
  await page.getByRole('link', { name: 'تعرفه‌ها' }).click();
  await expect(page.getByLabel('قیمت')).toHaveValue('200');
  await page.getByRole('link', { name: 'بازپرداخت‌ها', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'رسیدگی به بازپرداخت‌ها' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'بازپرداخت‌ها', exact: true })).toHaveAttribute('aria-current', 'page');
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
