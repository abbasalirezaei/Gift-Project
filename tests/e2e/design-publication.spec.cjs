const { expect, test } = require('@playwright/test');

for (const [mode, content] of [['card', 'تبریک روی کارت'], ['board', 'اولین خاطره']]) {
  test(`the owner previews and explicitly publishes a ${mode} as unlisted`, async ({ browser, context, page, baseURL }) => {
    const slug = `publication-${mode}`;
    const publicPath = `/celebrations/${slug}`;
    const guest = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
    try {
      await guest.goto(publicPath);
      await expect(guest.getByText(content, { exact: true })).toHaveCount(0);
      expect((await guest.request.get(`http://127.0.0.1:4382/api${publicPath}`)).status()).toBe(404);
      await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
      await page.goto(`/dashboard/preview/${slug}`);
      await expect(page.getByText('پیش‌نمایش طرح ذخیره‌شده', { exact: true })).toBeVisible();
      await expect(page.getByText(content, { exact: true })).toBeVisible();
      await page.getByLabel('سطح دسترسی').selectOption('UNLISTED');
      await page.getByRole('button', { name: 'انتشار جشن', exact: true }).click();
      await expect(page.getByText('طرح منتشر شد.', { exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'مشاهدهٔ صفحهٔ منتشرشده' })).toHaveAttribute('href', publicPath);
      expect((await guest.goto(publicPath)).status()).toBe(200);
      await expect(guest.getByText(content, { exact: true })).toBeVisible();
      expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    } finally {
      await guest.close();
    }
  });
}
