import { test, expect } from '../../../fixtures/saucedemo.fixture';
import { env } from '../../../config/env';
import { users } from '../../../test-data/saucedemo/users';

test.describe('Login', () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test(
    'standard user can log in',
    { tag: '@smoke' },
    async ({ page, loginPage, inventoryPage }) => {
      await loginPage.login(users.standard, env.saucePassword);

      await expect(page).toHaveURL(/\/inventory\.html$/);
      await expect(inventoryPage.title).toHaveText('Products');
    },
  );

  test('locked-out user sees a clear error', async ({ page, loginPage }) => {
    await loginPage.login(users.lockedOut, env.saucePassword);

    await expect(loginPage.error).toHaveText('Epic sadface: Sorry, this user has been locked out.');
    await expect(page).not.toHaveURL(/inventory/);
  });

  test('wrong password is rejected', async ({ loginPage }) => {
    await loginPage.login(users.standard, 'not-the-password');

    await expect(loginPage.error).toHaveText(
      'Epic sadface: Username and password do not match any user in this service',
    );
  });

  const missingFields = [
    { case: 'username', username: '', password: 'anything', message: 'Username is required' },
    { case: 'password', username: users.standard, password: '', message: 'Password is required' },
  ];
  for (const { case: field, username, password, message } of missingFields) {
    test(`empty ${field} shows "${message}"`, async ({ loginPage }) => {
      await loginPage.login(username, password);

      await expect(loginPage.error).toHaveText(`Epic sadface: ${message}`);
    });
  }

  test('performance_glitch_user logs in despite the slow response', async ({
    page,
    loginPage,
    inventoryPage,
  }) => {
    await loginPage.login(users.performanceGlitch, env.saucePassword);

    // Measured at ~5s locally, longer than the 5s default. In CI the page then also took
    // over 5s to render after the URL changed, so the long wait goes on the thing the user
    // actually waits for (the products page being drawn), not on the URL. Only this step
    // waits longer; the global timeout stays strict so real slowness elsewhere fails fast.
    await expect(inventoryPage.title).toHaveText('Products', { timeout: 15_000 });
    await expect(page).toHaveURL(/\/inventory\.html$/);
  });
});

test.describe('Access control', () => {
  test('inventory is blocked when logged out', async ({ page, loginPage }) => {
    await page.goto('/inventory.html');

    await expect(loginPage.error).toHaveText(
      "Epic sadface: You can only access '/inventory.html' when you are logged in.",
    );
  });

  test.describe('when logged in', () => {
    test.use({ role: 'standard' });

    test(
      'logout ends the session',
      { tag: '@smoke' },
      async ({ page, inventoryPage, loginPage }) => {
        await inventoryPage.goto();
        await inventoryPage.header.logout();

        await expect(loginPage.loginButton).toBeVisible();

        // The session must really be gone, not just the page changed.
        await page.goto('/inventory.html');
        await expect(loginPage.error).toContainText('when you are logged in');
      },
    );
  });
});
