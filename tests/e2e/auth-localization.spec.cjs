const { expect, test } = require('@playwright/test');

test('English is applied from sign-in through registration and recovery', async ({ context, page, baseURL }) => {
  await context.addCookies([{ name: 'gift_locale', value: 'en-US', url: baseURL }]);
  await page.goto('/login?returnTo=%2Fc%2Fgift-fixture%2Fvote');
  await page.getByRole('link', { name: 'Register' }).click();
  await expect(page.getByRole('main')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible();
  await page.getByLabel('Display name').fill('Test Participant');
  await page.getByLabel('Email', { exact: true }).fill('person@example.test');
  await page.getByLabel('Password', { exact: true }).fill('long-Fixture-Password');
  await page.getByLabel('Confirm password', { exact: true }).fill('long-Fixture-Password');
  await page.route('**/api/auth/register/request', route => route.fulfill({ json: { registrationId: 'fixture' } }));
  await page.getByRole('button', { name: 'Get verification code' }).click();
  await expect(page.getByRole('group', { name: 'Six-digit verification code' })).toBeVisible();
  await page.goto('/login/reset');
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await page.route('**/api/auth/password/reset/request', route => route.fulfill({ json: { resetId: 'fixture' } }));
  await page.getByLabel('Email').fill('person@example.test');
  await page.getByRole('button', { name: 'Get recovery code' }).click();
  await expect(page.getByLabel('Recovery code')).toBeVisible();
});
