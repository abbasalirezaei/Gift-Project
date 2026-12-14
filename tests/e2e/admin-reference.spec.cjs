const { expect, test } = require('@playwright/test');

const sections = [
  'dashboard', 'users', 'celebrations', 'reports', 'templates', 'catalog', 'media',
  'gifts', 'notifications', 'invitations', 'transactions', 'refunds', 'audit-logs',
  'system-settings', 'permissions',
];

test('audit filters allow past Persian dates and validate range order', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/admin?tab=audit-logs&from=2025-03-22&through=2025-03-21');
  await expect(page.locator('.admin-section').getByRole('alert')).toContainText('تاریخ پایان');
  await page.getByRole('button', { name: /^از تاریخ/ }).click();
  await page.locator('button[data-date="2025-03-21"]:visible').click();
  await page.getByRole('button', { name: 'اعمال فیلتر' }).click();
  await expect(page).toHaveURL(/from=2025-03-21/);
  await expect(page.locator('.admin-section').getByRole('alert')).toHaveCount(0);
});

for (const section of sections) {
  test(`admin ${section} fits the reference viewports`, async ({ context, page, baseURL }, result) => {
    await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
    const endpoint = section === 'refunds' ? '/admin/refunds?q=fixture-preview'
      : section === 'reports' ? '/admin?tab=reports&type=SPAM' : `/admin?tab=${section}`;
    const response = await page.goto(endpoint);
    expect(response.status()).toBe(200);
    await expect(page.locator(`[data-admin-section="${section}"] h1`)).toBeVisible();
    if (['reports', 'refunds', 'audit-logs'].includes(section)) await expect(page.locator('.admin-review-detail')).toBeVisible();
    if (section === 'dashboard') await expect(page.locator('.admin-activity-chart .admin-series-line')).toHaveCount(2);
    if (section === 'transactions') {
      const csv = await page.locator('a[download="transactions.csv"]').getAttribute('href');
      expect(decodeURIComponent(csv)).toContain('"fixture-payment"');
    }
    for (const width of [1672, 1440, 1024, 390]) {
      await page.setViewportSize({ width, height: 941 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: result.outputPath(`${section}-${width}.png`), fullPage: true, animations: 'disabled' });
    }
    if (section === 'dashboard') {
      await page.getByRole('button', { name: 'منوی مدیریت' }).click();
      await expect(page.locator('#admin-drawer').getByRole('link', { name: 'کاربران', exact: true })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('#admin-drawer')).toBeHidden();
    }
  });
}
