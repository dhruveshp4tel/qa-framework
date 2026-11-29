import { users } from '../test-data/saucedemo/users';
import { env } from './env';

export type AppKind = 'ui' | 'api';

/**
 * Tier tags used by every app. Every test is @regression (the full set, run nightly);
 * the critical paths are also @smoke (run on every pull request).
 */
export const TIER_TAGS = ['@smoke', '@regression'] as const;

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
  /** Users the tests run as. Each role is also a tag: `--grep @problem_user`. */
  roles: readonly string[];
  /** Every tag this app's tests may use. `npm run check:tags` rejects anything else. */
  tags: readonly string[];
  /** UI only: the attribute `page.getByTestId()` looks for. */
  testIdAttribute?: string;
}

/** Builds an entry's tag list: the shared tiers plus one tag per role. */
function tagsFor(roles: readonly string[]): string[] {
  return [...TIER_TAGS, ...roles.map((role) => `@${role}`)];
}

const sauceRoles = [
  users.standard,
  users.lockedOut,
  users.problem,
  users.performanceGlitch,
] as const;

/**
 * The app registry: one entry per application under test.
 * playwright.config.ts builds its projects from this list; the runner itself never changes.
 * The steps to onboard another app are in the README ("Adding an app").
 */
export const apps: readonly AppConfig[] = [
  {
    name: 'saucedemo',
    kind: 'ui',
    baseURL: env.sauceBaseUrl,
    testMatch: ['ui/saucedemo/**/*.spec.ts', 'triage/**/*.spec.ts'],
    roles: sauceRoles,
    tags: tagsFor(sauceRoles),
    testIdAttribute: 'data-test',
  },
  {
    name: 'restful-booker',
    kind: 'api',
    baseURL: env.bookerBaseUrl,
    testMatch: ['api/restful-booker/**/*.spec.ts'],
    // One account, used for token auth on writes; not tagged per test.
    roles: ['admin'],
    tags: tagsFor([]),
  },
  {
    name: 'todomvc',
    kind: 'ui',
    baseURL: env.todomvcBaseUrl,
    testMatch: ['ui/todomvc/**/*.spec.ts'],
    roles: [],
    tags: tagsFor([]),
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
