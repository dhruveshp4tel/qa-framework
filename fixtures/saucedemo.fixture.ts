import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { test as base, expect, type Browser } from '@playwright/test';
import { env } from '../config/env';
import { CartPage } from '../pages/saucedemo/CartPage';
import {
  CheckoutCompletePage,
  CheckoutInfoPage,
  CheckoutOverviewPage,
} from '../pages/saucedemo/CheckoutPages';
import { InventoryPage } from '../pages/saucedemo/InventoryPage';
import { LoginPage } from '../pages/saucedemo/LoginPage';
import { ProductPage } from '../pages/saucedemo/ProductPage';
import { users, type Role } from '../test-data/saucedemo/users';

/**
 * Sauce Demo's session cookie lasts 10 minutes. Saved sessions are refreshed well
 * before that, so long runs (e.g. --repeat-each) never reuse an expired login.
 */
const SESSION_MAX_AGE_MS = 5 * 60 * 1000;

/** performance_glitch_user takes ~5s to log in (measured), so allow more than the 5s default. */
const LOGIN_TIMEOUT_MS = 15_000;

interface SauceFixtures {
  /** Who the test runs as. `null` = logged out (default). Set with `test.use({ role: 'standard' })`. */
  role: Role | null;
  loginPage: LoginPage;
  inventoryPage: InventoryPage;
  productPage: ProductPage;
  cartPage: CartPage;
  checkoutInfoPage: CheckoutInfoPage;
  checkoutOverviewPage: CheckoutOverviewPage;
  checkoutCompletePage: CheckoutCompletePage;
}

interface SauceWorkerFixtures {
  /** Returns the path of a saved, logged-in session for this role (logs in on first use). */
  sessionFor: (role: Role) => Promise<string>;
}

async function loginAndSaveSession(
  browser: Browser,
  baseURL: string,
  role: Role,
  file: string,
): Promise<void> {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(users[role], env.saucePassword);
    await expect(page).toHaveURL(/\/inventory\.html$/, { timeout: LOGIN_TIMEOUT_MS });
    await context.storageState({ path: file });
  } finally {
    await context.close();
  }
}

export const test = base.extend<SauceFixtures, SauceWorkerFixtures>({
  role: [null, { option: true }],

  // Worker-scoped: one login per role per worker, shared by every test in that worker.
  sessionFor: [
    async ({ browser, playwright }, use, workerInfo) => {
      const { baseURL, testIdAttribute } = workerInfo.project.use;
      if (!baseURL) throw new Error(`Project "${workerInfo.project.name}" has no baseURL.`);
      // The project's testIdAttribute is applied to the test's own `page`, not to contexts
      // created by hand, so set it explicitly or getByTestId() looks for data-testid.
      if (testIdAttribute) playwright.selectors.setTestIdAttribute(testIdAttribute);

      const dir = path.join(workerInfo.project.outputDir, '.auth');
      await mkdir(dir, { recursive: true });
      const saved = new Map<Role, { file: string; savedAt: number }>();

      await use(async (role) => {
        const cached = saved.get(role);
        if (cached && Date.now() - cached.savedAt < SESSION_MAX_AGE_MS) return cached.file;

        const file = path.join(dir, `${role}-worker${workerInfo.workerIndex}.json`);
        await loginAndSaveSession(browser, baseURL, role, file);
        saved.set(role, { file, savedAt: Date.now() });
        return file;
      });
    },
    { scope: 'worker' },
  ],

  // Each test still gets a brand-new browser context, just pre-loaded with the saved session.
  // The session is saved straight after login, so every test starts with an empty cart.
  storageState: async ({ role, sessionFor, storageState }, use) => {
    await use(role ? await sessionFor(role) : storageState);
  },

  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  inventoryPage: async ({ page }, use) => use(new InventoryPage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  checkoutInfoPage: async ({ page }, use) => use(new CheckoutInfoPage(page)),
  checkoutOverviewPage: async ({ page }, use) => use(new CheckoutOverviewPage(page)),
  checkoutCompletePage: async ({ page }, use) => use(new CheckoutCompletePage(page)),
});

export { expect };
