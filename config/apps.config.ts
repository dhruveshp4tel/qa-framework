import { env } from './env';

export type AppKind = 'ui' | 'api';

export interface AppConfig {
  /** Also used as the Playwright project name, e.g. `--project=saucedemo`. */
  name: string;
  kind: AppKind;
  baseURL: string;
  /**
   * Spec file patterns, relative to tests/. A list rather than one folder, so specs that
   * belong to an app but live elsewhere (e.g. tests/triage/) still run in its project.
   */
  testMatch: string[];
  /** UI only: the attribute `page.getByTestId()` looks for. */
  testIdAttribute?: string;
}

/**
 * The app registry: one entry per application under test.
 * playwright.config.ts builds its projects from this list; the runner itself never changes.
 *
 * To add an app:
 *   1. Add an entry below (name, kind, baseURL, testMatch, testIdAttribute for UI apps).
 *   2. Add its base URL to config/env.ts and .env.example.
 *   3. Put page objects in pages/<name>/ (or an API client in api/clients/) and specs where
 *      testMatch points, e.g. tests/ui/<name>/.
 *   4. Run it alone with `APP=<name> npx playwright test`, or `--project=<name>`.
 */
export const apps: readonly AppConfig[] = [
  {
    name: 'saucedemo',
    kind: 'ui',
    baseURL: env.sauceBaseUrl,
    testMatch: ['ui/saucedemo/**/*.spec.ts', 'triage/**/*.spec.ts'],
    testIdAttribute: 'data-test',
  },
  {
    name: 'restful-booker',
    kind: 'api',
    baseURL: env.bookerBaseUrl,
    testMatch: ['api/restful-booker/**/*.spec.ts'],
  },
  {
    name: 'todomvc',
    kind: 'ui',
    baseURL: env.todomvcBaseUrl,
    testMatch: ['ui/todomvc/**/*.spec.ts'],
    testIdAttribute: 'data-testid',
  },
];

/**
 * Picks the apps to run from the APP setting: `all`, one name, or a comma list
 * (`APP=saucedemo,todomvc`). An unknown name fails fast with the valid options,
 * so a typo never turns into a silent "0 tests ran" green build.
 */
export function selectApps(selection: string): AppConfig[] {
  if (selection === 'all') return [...apps];

  const wanted = selection
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const unknown = wanted.filter((name) => !apps.some((app) => app.name === name));
  if (unknown.length > 0) {
    const valid = ['all', ...apps.map((app) => app.name)].join(', ');
    throw new Error(`Unknown APP value: ${unknown.join(', ')}. Valid values: ${valid}.`);
  }

  return apps.filter((app) => wanted.includes(app.name));
}
