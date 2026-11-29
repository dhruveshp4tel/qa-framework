import { existsSync } from 'node:fs';
import path from 'node:path';

// Load .env if present (local runs). In CI there is no file; values come from secrets.
// Values already set in the shell/CI take precedence over the file.
const envFile = path.resolve(__dirname, '..', '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing environment variable ${name}. ` +
        `Locally: copy .env.example to .env and set it. In CI: add it as a repository secret.`,
    );
  }
  return value;
}

function optional(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value ? value : fallback;
}

/**
 * Typed access to configuration.
 * Every property is a getter, so a value is read only when a test uses it:
 * a missing secret fails just the tests that need it, with a clear message,
 * instead of crashing the whole run at startup.
 */
export const env = {
  get isCI(): boolean {
    return Boolean(process.env.CI);
  },
  get app(): string {
    return optional('APP', 'all');
  },

  get sauceBaseUrl(): string {
    return optional('SAUCE_BASE_URL', 'https://www.saucedemo.com');
  },
  get saucePassword(): string {
    return required('SAUCE_PASSWORD');
  },

  get bookerBaseUrl(): string {
    return optional('BOOKER_BASE_URL', 'https://restful-booker.herokuapp.com');
  },
  get bookerUsername(): string {
    return optional('BOOKER_USERNAME', 'admin');
  },
  get bookerPassword(): string {
    return required('BOOKER_PASSWORD');
  },

  get todomvcBaseUrl(): string {
    return optional('TODOMVC_BASE_URL', 'https://demo.playwright.dev/todomvc');
  },
};
