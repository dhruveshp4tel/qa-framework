import { defineConfig, devices, type Project } from '@playwright/test';
import { env } from './config/env';
import { selectApps, type AppConfig } from './config/apps.config';

/** One Playwright project per app in the registry. */
function toProject(app: AppConfig): Project {
  if (app.kind === 'api') {
    return {
      name: app.name,
      testDir: './tests',
      testMatch: app.testMatch,
      metadata: { tags: app.tags, roles: app.roles },
      use: {
        baseURL: app.baseURL,
        // Restful-Booker negotiates on Accept: no header gives 418, application/xml gives XML.
        extraHTTPHeaders: { Accept: 'application/json' },
      },
    };
  }

  return {
    name: app.name,
    testDir: './tests',
    testMatch: app.testMatch,
    metadata: { tags: app.tags, roles: app.roles },
    use: {
      ...devices['Desktop Chrome'],
      baseURL: app.baseURL,
      ...(app.testIdAttribute ? { testIdAttribute: app.testIdAttribute } : {}),
    },
  };
}

export default defineConfig({
  fullyParallel: true,
  // A stray test.only must never silently shrink the CI run.
  forbidOnly: env.isCI,
  // Retries only in CI: locally a flaky test should fail immediately so it gets noticed.
  retries: env.isCI ? 2 : 0,
  workers: env.isCI ? 2 : undefined,

  // Defaults kept on purpose. A slow test opts in locally (test.slow()), never globally.
  timeout: 30_000,
  expect: { timeout: 5_000 },

  reporter: env.isCI
    ? [
        ['github'],
        ['list'],
        ['html', { open: 'never' }],
        ['junit', { outputFile: 'test-results/junit.xml' }],
      ]
    : [['list'], ['html', { open: 'on-failure' }]],

  use: {
    // Evidence for failures without paying the cost on every passing test.
    trace: env.isCI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: selectApps(env.app).map(toProject),
});
