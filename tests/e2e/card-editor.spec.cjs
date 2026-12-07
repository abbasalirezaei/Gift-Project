const { expect, test } = require('@playwright/test');

const route = '/dashboard/design/editor-fixture/card';

test('card text and typography update the canvas, persist, and fit a mobile viewport', async ({ context, page, baseURL }, testInfo) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(route);
  await expect(page.getByRole('heading', { name: 'ویرایشگر کارت' })).toBeVisible();
  await page.getByRole('button', { name: 'افزودن متن', exact: true }).click();
  await page.getByRole('textbox', { name: 'متن کارت', exact: true }).fill('جشنت مبارک، بهار!');
  await page.getByLabel('قلم متن', { exact: true }).selectOption('serif');
  await page.getByRole('slider', { name: /اندازهٔ متن/ }).press('ArrowRight');
  await page.getByLabel('رنگ متن', { exact: true }).fill('#713d64');
  const stage = page.getByRole('region', { name: 'بوم کارت' });
  const preview = stage.getByText('جشنت مبارک، بهار!', { exact: true });
  await expect(preview).toBeVisible();
  await expect(preview).toHaveCSS('color', 'rgb(113, 61, 100)');
  await page.getByLabel('رنگ پس‌زمینه', { exact: true }).fill('#f1e2d3');
  await expect(page.getByText('کارت ذخیره شد.', { exact: true })).toBeVisible();
  const screenshot = { fullPage: true, style: 'nextjs-portal { display: none !important; }' };
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('editor-desktop.png') });
  await page.reload();
  await expect(preview).toBeVisible();
  await expect(preview).toHaveCSS('color', 'rgb(113, 61, 100)');
  await expect(page.getByLabel('رنگ پس‌زمینه', { exact: true })).toHaveValue('#f1e2d3');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(preview).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('editor-mobile.png') });

  const endpoint = 'http://127.0.0.1:4382/api/owner/celebrations/editor-fixture/card';
  const fresh = await context.request.get(endpoint);
  expect(fresh.ok()).toBeTruthy();
  const { version, document } = await fresh.json();
  const newer = await context.request.post(endpoint + '/edit', {
    data: { version, command: { action: 'save', document } },
  });
  expect(newer.ok()).toBeTruthy();
  await page.getByRole('textbox', { name: 'متن کارت', exact: true }).fill('متن ذخیره‌نشده');
  await expect(page.getByText(/نسخهٔ کارت تغییر کرده است/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'متن کارت', exact: true })).toHaveValue('متن ذخیره‌نشده');
});

test('stickers and uploaded images can be reordered, removed and saved as card layers', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto(route);
  await page.getByRole('button', { name: 'افزودن استیکر قلب', exact: true }).click();
  await page.getByRole('button', { name: 'افزودن استیکر گل', exact: true }).click();
  await page.getByRole('button', { name: 'یک لایه عقب', exact: true }).click();
  const canvas = page.getByRole('region', { name: 'بوم کارت' });
  const order = () => canvas.locator('.card-studio-layer').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')));
  expect((await order()).slice(-2)).toEqual(['انتخاب استیکر گل', 'انتخاب استیکر قلب']);
  await page.getByRole('button', { name: 'برداشتن لایه', exact: true }).click();
  await expect(canvas.getByRole('button', { name: 'انتخاب استیکر گل' })).toHaveCount(0);
  await page.locator('summary').getByText('افزودن تصویر به کارت', { exact: true }).click();
  await page.getByLabel('انتخاب تصویر').setInputFiles({
    name: 'card-layer.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aA1sAAAAASUVORK5CYII=', 'base64'),
  });
  await page.getByRole('button', { name: 'بارگذاری تصویر' }).click();
  const image = canvas.getByRole('button', { name: /انتخاب تصویر/ }).locator('img');
  await expect(image).toBeVisible();
  await expect(page.getByText('کارت ذخیره شد.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(image).toHaveAttribute('src', /\/card\/media\//);
  await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBeGreaterThan(0);
  await expect(canvas.getByRole('button', { name: 'انتخاب استیکر قلب' })).toBeVisible();
});

test('undo and redo autosave without overwriting edits made during a request', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto(route);
  const stage = page.getByRole('region', { name: 'بوم کارت' });
  const star = stage.getByRole('button', { name: 'انتخاب استیکر ستاره', exact: true });
  const saved = page.getByText('کارت ذخیره شد.', { exact: true });
  await page.getByRole('button', { name: 'افزودن استیکر ستاره', exact: true }).click();
  await expect(star).toBeVisible();
  await expect(saved).toBeVisible();
  await page.getByRole('button', { name: 'واگرد', exact: true }).click();
  await expect(star).toHaveCount(0);
  await expect(saved).toBeVisible();
  await page.getByRole('button', { name: 'بازانجام', exact: true }).click();
  await expect(star).toBeVisible();
  await expect(saved).toBeVisible();

  await page.getByRole('button', { name: 'افزودن متن', exact: true }).click();
  const text = page.getByRole('textbox', { name: 'متن کارت', exact: true });
  await text.fill('نسخهٔ نخست خودکار');
  await expect(page.getByRole('status').filter({ hasText: 'در حال ذخیره…' })).toBeVisible();
  await text.fill('نسخهٔ نهایی خودکار');
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(stage.getByText('نسخهٔ نهایی خودکار', { exact: true })).toBeVisible();
  await expect(star).toBeVisible();
});
