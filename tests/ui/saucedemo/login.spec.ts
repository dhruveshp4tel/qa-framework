import { test, expect } from '../../../fixtures/saucedemo.fixture';
import { env } from '../../../config/env';
import { users } from '../../../test-data/saucedemo/users';

test.describe('Login', { tag: '@regression' }, () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test(
    'standard user can log in',
    { tag: ['@smoke', '@standard_user'] },
    async ({ page, loginPage, inventoryPage }) => {
      await loginPage.login(users.standard, env.saucePassword);

      await expect(page).toHaveURL(/\/inventory\.html$/);
      await expect(inventoryPage.title).toHaveText('Products');
    },
  );

  test('wrong password is rejected', { tag: '@standard_user' }, async ({ page, loginPage }) => {
    await loginPage.login(users.standard, 'not-the-password');

    await expect(loginPage.error).toHaveText(
      'Epic sadface: Username and password do not match any user in this service',
    );
    await expect(page).not.toHaveURL(/inventory/);
  });

  test(
    'locked-out user sees a clear error',
    { tag: '@locked_out_user' },
    async ({ page, loginPage }) => {
      await loginPage.login(users.lockedOut, env.saucePassword);

      await expect(loginPage.error).toHaveText(
        'Epic sadface: Sorry, this user has been locked out.',
      );
      await expect(page).not.toHaveURL(/inventory/);
    },
  );

  test(
    'performance_glitch_user logs in reliably despite the slow response',
    { tag: '@performance_glitch_user' },
    async ({ page, loginPage, inventoryPage }) => {
      await loginPage.login(users.performanceGlitch, env.saucePassword);

      // Measured at ~5s locally, longer than the 5s default. In CI the page then also took
      // over 5s to render after the URL changed, so the long wait goes on the thing the user
      // actually waits for (the products page being drawn), not on the URL. Only this step
      // waits longer; the global timeout stays strict so real slowness elsewhere fails fast.
      await expect(inventoryPage.title).toHaveText('Products', { timeout: 15_000 });
      await expect(page).toHaveURL(/\/inventory\.html$/);
    },
  );
});

test.describe('Access control', { tag: '@regression' }, () => {
  test(
    'a protected page sends a logged-out user to login',
    { tag: '@smoke' },
    async ({ page, loginPage }) => {
      await page.goto('/inventory.html');

      await expect(loginPage.loginButton).toBeVisible();
      await expect(loginPage.error).toHaveText(
        "Epic sadface: You can only access '/inventory.html' when you are logged in.",
      );
    },
  );
});
