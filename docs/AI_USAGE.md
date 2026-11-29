# AI usage

## Tools and what I used them for

I used **Claude Code** (an AI coding assistant, in VS Code) as a pair programmer for:

- **Exploring the apps:** throwaway Playwright and curl scripts that listed Sauce Demo's
  `data-test` attributes, compared `problem_user` with `standard_user`, and recorded every
  Restful-Booker status code before I wrote any assertion.
- **Drafting code** (page objects, fixtures, the API client, the CI workflow) and **docs**, which I
  then reviewed, ran and changed.
- **Checking its own and my work:** running repeat and stress runs, reading CI logs, and downloading
  artifacts.

My rule: nothing was committed until I had run it and could explain it. Most of the checks described
in [`RELIABILITY.md`](RELIABILITY.md) and [`TRIAGE.md`](TRIAGE.md) come from applying that rule to
AI-written code.

## Where it was wrong, and how I caught it

**The nightly "full suite" ran only the smoke tests.** The AI wrote the CI step that chooses the
suite as `cond && '' || '@smoke'`. In GitHub Actions expressions an empty string is falsy, so this
**always** gives `@smoke`. The first manual full run was green, so the mistake was easy to miss. I
caught it because the log said _"Running 11 tests"_ instead of 68. It was fixed with an explicit
`SUITE=full|smoke` value, and a full run on the PR branch then showed 68 tests before merging
([PR #2](https://github.com/dhruveshp4tel/qa-framework/pull/2)).

Smaller ones, caught the same way, by running things:

- It installed TypeScript 7, which `typescript-eslint` doesn't support yet (npm reported the
  conflict), so I pinned 6.0.
- Its first role fixture made 20 tests time out: contexts created by hand don't inherit the
  project's `testIdAttribute`.
- A separate AI-written study guide claimed the triage snippet had syntax errors. It compiles
  cleanly under strict `tsc`.

## Where it saved real time, and how I verified it

**Mapping each app's real behaviour before writing tests.** In minutes, the probe scripts produced
the selectors, the five `problem_user` defects, `performance_glitch_user`'s 5.1 s login, and
Restful-Booker's quirks: 201 on DELETE, 405 for a missing ID, 418 with no `Accept` header, and a
non-numeric price stored as `null`. Doing that by hand would have taken me a lot longer. I verified
it by re-checking every status code with curl, and by **control-running** the `problem_user`
`test.fail()` tests as `standard_user`. All five then "unexpectedly passed", which proves each one
fails only because of the defect, not because of a wrong locator.
