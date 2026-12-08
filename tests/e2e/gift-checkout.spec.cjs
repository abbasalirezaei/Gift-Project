const { expect, test } = require('@playwright/test');

const slug = 'checkout-fixture';
const contribution = `/c/${slug}/contribute`;
const screenshot = { fullPage: true, style: 'nextjs-portal { display: none !important; }' };

test('the simulated checkout follows the English browser preference', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_locale', value: 'en-US', url: baseURL }]);
  await page.goto(contribution);
  await expect(page.getByRole('main')).toHaveAttribute('dir', 'ltr');
  await page.getByLabel('Contribution amount', { exact: true }).fill('4200');
  await page.getByRole('button', { name: 'Continue to test payment' }).click();
  await page.getByRole('button', { name: 'Simulate successful payment' }).click();
  await expect(page.getByText('The test payment succeeded.')).toBeVisible();
});

test('a guest pays in the simulator and refreshing preserves the result', async ({ browser, baseURL, page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`/celebrations/${slug}`);
  await page.getByRole('link', { name: 'مشارکت مالی', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${contribution}$`));
  await page.getByLabel('مبلغ مشارکت').fill('۱۲۵۰۰');
  await page.getByRole('checkbox', { name: 'مشارکت ناشناس' }).check();
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('contribute-desktop.png') });
  await page.getByRole('button', { name: 'ادامه به پرداخت آزمایشی' }).click();
  await expect(page).toHaveURL(/\/checkout\?payment=/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'پرداخت آزمایشی' })).toBeVisible();
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('checkout-desktop.png') });
  await page.getByRole('button', { name: 'شبیه‌سازی پرداخت موفق' }).click();
  await expect(page.getByText('پرداخت آزمایشی موفق بود.', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/payment\/result\?payment=/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByText('پرداخت آزمایشی موفق بود.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ ...screenshot, path: testInfo.outputPath('payment-mobile.png') });
  const stranger = await browser.newPage({ baseURL });
  try {
    await stranger.goto(page.url());
    await expect(stranger.getByText('پرداخت آزمایشی موفق بود.', { exact: true })).toHaveCount(0);
  } finally {
    await stranger.close();
  }
});

test('a signed-in participant can simulate a failed or cancelled checkout', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  for (const [label, result] of [
    ['شبیه‌سازی پرداخت ناموفق', 'پرداخت آزمایشی ناموفق بود.'],
    ['لغو پرداخت', 'پرداخت آزمایشی لغو شد.'],
  ]) {
    await page.goto(contribution);
    await page.getByLabel('مبلغ مشارکت').fill('3000');
    await page.getByRole('button', { name: 'ادامه به پرداخت آزمایشی' }).click();
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(page.getByText(result, { exact: true })).toBeVisible();
  }
});
