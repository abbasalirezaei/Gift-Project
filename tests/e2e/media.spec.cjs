const { expect, test } = require('@playwright/test');

test('a user previews an image, uploads it and sees it in the personal library', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/me/media');
  const imageField = page.getByLabel('انتخاب تصویر');
  await expect(imageField).toBeEnabled();
  await imageField.setInputFiles({
    name: 'stage-c.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aA1sAAAAASUVORK5CYII=', 'base64'),
  });
  await expect(page.getByAltText('پیش‌نمایش تصویر انتخاب‌شده')).toBeVisible();
  await page.getByRole('button', { name: 'بارگذاری تصویر' }).click();
  await expect(page.getByText('تصویر بارگذاری شد.')).toBeVisible();
  await expect(page.getByAltText('stage-c.png')).toBeVisible();
});
