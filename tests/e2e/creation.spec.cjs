const { expect, test } = require('@playwright/test');

test('the card preview opens to an inside spread and ends at the back cover', async ({ context, page, baseURL }, testInfo) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/create');
  await page.getByLabel('عنوان کارت').fill('جشن تازه');
  const viewer = page.getByRole('region', { name: 'نمای کارت' });
  await expect(viewer.locator('.viewer-leaf[data-kind="cover"] .celebration-card')).toHaveCSS('background-image', /card-photos\/birthday\.webp/);
  const next = viewer.getByRole('button', { name: 'صفحهٔ بعد' });
  await next.click();
  await expect(viewer.getByRole('heading', { name: 'جشن تازه', exact: true })).toBeVisible();
  await expect(viewer.getByRole('heading', { name: 'پیام‌های کارت' })).toBeVisible();
  const spread = viewer.locator('.viewer-page[aria-hidden="false"]');
  await expect(spread).toHaveAttribute('data-spread', 'true');
  await expect(spread.locator('.viewer-leaf')).toHaveCount(2);
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await viewer.screenshot({ path: testInfo.outputPath(`card-spread-${width}.png`), caret: 'initial' });
  }
  await next.click();
  await expect(viewer.getByRole('status')).toHaveText('پشت جلد');
  await expect(next).toBeDisabled();
});

test('password login reports a failure and resumes the intended wizard', async ({ page }) => {
  await page.goto('/create');
  await expect(page).toHaveURL(/\/login\?create=1/);
  await page.locator('#account-email').fill('browser@example.test');
  await page.locator('#account-password').fill('incorrect-password');
  await page.getByRole('button', { name: 'ورود', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'ایمیل یا رمز عبور صحیح نیست.' })).toBeVisible();

  await page.locator('#account-password').fill('fixture-password');
  await page.getByRole('button', { name: 'ورود', exact: true }).click();
  await expect(page).toHaveURL(/\/create(?:\?|$)/);
  await expect(page.getByRole('heading', { name: 'طراحی کارت' })).toBeVisible();
});

test('creation wizard validates input and restores a draft after reload', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/create');
  await page.getByRole('button', { name: 'ادامه', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'عنوان کارت را وارد کنید.' })).toBeVisible();
  await page.getByLabel('عنوان کارت').fill('جشن آزمون');
  const coverFont = page.getByRole('combobox', { name: /قلم متن روی کارت/ });
  await expect(coverFont.locator('option')).toHaveCount(22);
  await coverFont.selectOption('nazanin');
  await expect(page.locator('.wizard-font-sample')).toHaveCSS('font-family', /B Nazanin/);
  await page.getByRole('combobox', { name: /مناسبت/ }).selectOption('BIRTHDAY');
  await page.getByRole('button', { name: 'ادامه', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'تنظیمات', exact: true })).toBeVisible();
  for (const width of [1440, 953, 768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    const option = page.getByRole('checkbox', { name: 'امکان مشارکت ناشناس' });
    const geometry = await option.evaluate(input => {
      const { width, height } = input.getBoundingClientRect();
      const row = input.closest('label').getBoundingClientRect();
      const text = input.nextElementSibling.getBoundingClientRect();
      return { width, height, fits: text.left >= row.left && text.right <= row.right, rowHeight: row.height };
    });
    expect(geometry.width).toBeLessThanOrEqual(24);
    expect(geometry.height).toBeLessThanOrEqual(24);
    expect(geometry.fits).toBe(true);
    expect(geometry.rowHeight).toBeLessThanOrEqual(56);
  }
  await page.getByRole('checkbox', { name: 'جمع‌آوری هدیهٔ نقدی' }).check();
  await expect(page.getByRole('combobox', { name: /واحد پول/ })).toBeVisible();
  await page.getByRole('checkbox', { name: 'جمع‌آوری هدیهٔ نقدی' }).uncheck();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'تنظیمات', exact: true })).toBeVisible();
  await expect(page.getByText('پیش‌نویس این دستگاه بازیابی شد.')).toBeVisible();
  await page.getByRole('button', { name: 'مرحلهٔ قبل' }).click();
  await expect(page.getByLabel('عنوان کارت')).toHaveValue('جشن آزمون');
  await expect(coverFont).toHaveValue('nazanin');
  await page.getByRole('button', { name: 'ادامه', exact: true }).click();
  await page.getByRole('button', { name: 'ادامه', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'مرور و ذخیره' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ایجاد کارت', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'ویرایش طرح', exact: true }).click();
  await expect(page.getByLabel('عنوان کارت')).toHaveValue('جشن آزمون');
  await expect(page.getByRole('heading', { name: 'طراحی کارت', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'ادامه', exact: true }).click();
  await page.getByRole('radio', { name: /پریمیوم/ }).check();
  await page.getByRole('button', { name: 'ادامه', exact: true }).click();
  await expect(page.getByRole('radio', { name: /پرداخت فوری آزمایشی/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'ایجاد و پرداخت در آینده', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'ویرایش تنظیمات', exact: true }).click();
  await expect(page.getByRole('radio', { name: /پریمیوم/ })).toBeChecked();
});
