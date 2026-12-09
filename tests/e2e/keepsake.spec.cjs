const { expect, test } = require('@playwright/test');

test('the keepsake prints the published card and all recipient messages without host notes', async ({ context, page, baseURL }, testInfo) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.addInitScript(() => { window.print = () => { document.body.dataset.printRequested = 'true'; }; });
  await page.goto('/dashboard/manage/managed-fixture');
  await expect(page.locator('#messages').getByText('Private host note')).toBeVisible();
  await page.getByRole('button', { name: 'چاپ یا ذخیرهٔ PDF نمای گیرنده' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-print-requested', 'true');
  await page.emulateMedia({ media: 'print' });
  const keepsake = page.locator('.manage-print');
  await expect(keepsake.getByText('جشن تولدت مبارک')).toBeVisible();
  await expect(keepsake.getByText('بهترین‌ها برای تو')).toBeVisible();
  await expect(keepsake.getByText('Second recipient message')).toBeVisible();
  await expect(page.getByText('Private host note').filter({ visible: true })).toHaveCount(0);
  await expect(page.locator('.workspace-nav')).toBeHidden();
  const path = testInfo.outputPath('recipient-keepsake.pdf');
  const pdf = await page.pdf({ path, preferCSSPageSize: true, printBackground: true });
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  await testInfo.attach('Recipient keepsake', { path, contentType: 'application/pdf' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.emulateMedia({ media: 'screen' });
  await expect(page.getByRole('button', { name: 'چاپ یا ذخیرهٔ PDF نمای گیرنده' })).toBeEnabled();
});
