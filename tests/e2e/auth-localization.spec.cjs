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
  for (const [index, digit] of Array.from('123456').entries()) {
    await page.getByRole('textbox', { name: 'Digit ' + (index + 1) + ' of 6' }).fill(digit);
  }
  await page.route('**/api/auth/register/verify', async route => {
    expect(route.request().postDataJSON()).toEqual({
      registrationId: 'fixture', email: 'person@example.test', code: '123456',
    });
    await route.fulfill({ json: {} });
  });
  await page.getByRole('button', { name: 'Verify and create account' }).click();
  await expect(page).toHaveURL(url => url.pathname === '/login'
    && url.searchParams.get('registered') === '1'
    && url.searchParams.get('returnTo') === '/c/gift-fixture/vote');

  await page.goto('/login/reset');
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await page.route('**/api/auth/password/reset/request', route => route.fulfill({ json: { resetId: 'fixture' } }));
  await page.getByLabel('Email').fill('person@example.test');
  await page.getByRole('button', { name: 'Get recovery code' }).click();
  await expect(page.getByLabel('Recovery code')).toBeVisible();
  await page.getByLabel('Recovery code').fill('۱۲۳۴۵۶');
  await page.getByLabel('New password', { exact: true }).fill('new-Fixture-Password');
  await page.getByLabel('Confirm new password').fill('new-Fixture-Password');
  await page.route('**/api/auth/password/reset/verify', async route => {
    expect(route.request().postDataJSON()).toEqual({
      email: 'person@example.test', resetId: 'fixture', code: '123456', password: 'new-Fixture-Password',
    });
    await route.fulfill({ json: {} });
  });
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page).toHaveURL(/\/login\?reset=1$/);
});
