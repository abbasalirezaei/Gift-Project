const { expect, test } = require('@playwright/test');

test('board settings and moderation persist with a responsive live preview', async ({ context, page, baseURL }, testInfo) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/dashboard/design/board-editor-fixture/board');
  await expect(page.getByRole('heading', { name: 'ویرایشگر برد' })).toBeVisible();
  await page.getByLabel('عنوان سربرگ').fill('برد خاطره‌ها');
  await page.getByLabel('توضیحات سربرگ').fill('به یاد روزهای همکاری');
  await page.getByLabel('چیدمان', { exact: true }).selectOption('masonry');
  await page.getByLabel('تم', { exact: true }).selectOption('lavender');
  await page.getByRole('button', { name: 'افزودن نوشته' }).click();
  await page.getByLabel('عنوان نوشته').fill('اولین خاطره');
  await page.getByLabel('متن نوشته').fill('همراهی در یک روز بارانی');
  await page.getByRole('button', { name: 'سنجاق کردن', exact: true }).click();
  const preview = page.getByRole('region', { name: 'پیش‌نمایش برد' });
  await expect(preview.getByText('اولین خاطره', { exact: true })).toBeVisible();
  const endpoint = 'http://127.0.0.1:4382/api/owner/celebrations/board-editor-fixture/board';
  const save = async () => {
    const read = async () => (await context.request.get(endpoint)).json();
    const { version } = await read();
    await page.getByRole('button', { name: 'ذخیرهٔ برد' }).click();
    await expect.poll(async () => (await read()).version).toBe(version + 1);
    await expect(page.getByText('برد ذخیره شد.', { exact: true })).toBeVisible();
    return read();
  };
  const first = await save();
  expect(first.document).toMatchObject({
    layout: 'masonry', theme: 'lavender', posts: [{ title: 'اولین خاطره', pinned: true, hidden: false }],
  });
  await page.reload();
  await expect(preview.getByText('برد خاطره‌ها')).toBeVisible();
  await expect(preview.getByText('همراهی در یک روز بارانی')).toBeVisible();
  const screenshot = { fullPage: true, style: 'nextjs-portal { display: none !important; }' };
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('board-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('board-mobile.png') });
  await page.getByRole('button', { name: 'تکثیر', exact: true }).click();
  const titles = page.getByLabel('عنوان نوشته');
  await expect(titles).toHaveCount(2);
  await titles.nth(1).fill('خاطرهٔ دوم');
  await page.getByRole('button', { name: 'بالاتر', exact: true }).last().click();
  await expect(titles.first()).toHaveValue('خاطرهٔ دوم');
  await page.getByRole('button', { name: 'حذف', exact: true }).first().click();
  await expect(titles).toHaveCount(1);
  await page.getByRole('button', { name: 'پنهان کردن', exact: true }).click();
  await expect(preview.getByText('اولین خاطره', { exact: true })).toHaveCount(0);
  const second = await save();
  expect(second.document.posts[0]).toMatchObject({ hidden: true, pinned: true });
  const updated = await context.request.post(endpoint + '/edit', {
    data: { version: second.version, command: { action: 'save', document: second.document } },
  });
  expect(updated.ok()).toBeTruthy();
  await page.getByLabel('عنوان سربرگ').fill('ویرایش محلی');
  await page.getByRole('button', { name: 'ذخیرهٔ برد' }).click();
  await expect(page.getByText(/نسخهٔ برد تغییر کرده است/)).toBeVisible();
  await expect(page.getByLabel('عنوان سربرگ')).toHaveValue('ویرایش محلی');
});
