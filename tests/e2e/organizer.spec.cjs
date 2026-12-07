const { expect, test } = require('@playwright/test');

test('a host manages messages and still sees the financial contribution', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/dashboard/manage/organize-fixture/messages');
  await page.getByRole('button', { name: 'پنهان کردن', exact: true }).click();
  await expect(page.getByRole('button', { name: 'بازگرداندن نمایش' })).toBeVisible();
  await page.getByRole('button', { name: 'بازگرداندن نمایش' }).click();
  await page.getByRole('button', { name: 'سنجاق کردن', exact: true }).click();
  await expect(page.getByRole('button', { name: 'برداشتن سنجاق' })).toBeVisible();
  await page.locator('summary').getByText('حذف پیام', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'حذف پیام را تأیید می‌کنم' }).check();
  await page.getByRole('button', { name: 'تأیید حذف پیام' }).click();
  await expect(page.getByText(/حذف‌شده/)).toBeVisible();
  await expect(page.getByText('پیام مدیریتی آزمایشی')).toHaveCount(0);
  await page.goto('/dashboard/manage/organize-fixture/contributions');
  await expect(page.getByText(/ناشناس.*مالی.*تأییدشده/)).toBeVisible();
});

test('a host opens the member roster and sends an invitation', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_session', value: 'a'.repeat(43), url: baseURL }]);
  await page.goto('/dashboard/manage/organize-fixture/participants');
  await expect(page.getByRole('heading', { name: 'اعضای جشن' })).toBeVisible();
  await page.getByRole('link', { name: 'دعوت‌نامه‌ها' }).click();
  await page.getByLabel('ایمیل هم‌مدیر', { exact: true }).fill('invitee@example.test');
  await page.getByRole('button', { name: 'ارسال دعوت', exact: true }).click();
  await expect(page.getByText('ایمیل دعوت ارسال شد.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'باز کردن لینک دعوت' })).toHaveAttribute('href', '/invite/' + 'b'.repeat(43));
});
