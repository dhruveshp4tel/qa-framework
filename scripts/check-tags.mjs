// Fails if any test is untagged or uses a tag its app does not declare.
//
// Why: runs are selected by tag (`--grep @smoke` on PRs, `--grep @problem_user` by role).
// A test with no tier tag, or a typo such as `@smok`, silently drops out of those runs and
// the build stays green. The allowed tags come from the app registry (config/apps.config.ts),
// exposed to Playwright as each project's `metadata.tags`.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const playwrightCli = require.resolve('@playwright/test/cli');

const output = execFileSync(
  process.execPath,
  [playwrightCli, 'test', '--list', '--reporter=json'],
  // APP=all so every app's tests are checked, whatever the local .env says.
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, APP: 'all' } },
);
const report = JSON.parse(output);

const allowedByProject = new Map(
  report.config.projects.map((project) => [project.name, new Set(project.metadata.tags)]),
);

const problems = [];
let checked = 0;

function visit(suite) {
  for (const spec of suite.specs ?? []) {
    // The JSON report lists tags without the leading "@".
    const tags = spec.tags.map((tag) => `@${tag}`);
    for (const test of spec.tests) {
      checked += 1;
      const where = `${spec.file}:${spec.line} "${spec.title}" [${test.projectName}]`;
      const allowed = allowedByProject.get(test.projectName) ?? new Set();
      if (!tags.includes('@regression')) {
        problems.push(`${where}: missing @regression (every test belongs to the full suite)`);
      }
      for (const tag of tags.filter((t) => !allowed.has(t))) {
        problems.push(`${where}: tag ${tag} is not declared for this app in apps.config.ts`);
      }
    }
  }
  for (const child of suite.suites ?? []) visit(child);
}

for (const suite of report.suites) visit(suite);

if (problems.length > 0) {
  console.error(`Tag check failed (${problems.length} problem(s)):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Tag check passed: ${checked} tests, all tagged with declared tags.`);
