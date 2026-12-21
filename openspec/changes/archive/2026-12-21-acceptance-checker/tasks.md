# Tasks

## 1. Checker scaffold

- [x] 1.1 Add `@playwright/test` and `@axe-core/playwright` to the root devDependencies, create the Playwright config and `checker/run.mjs` skeleton with argument parsing (`--target`, `--dist`, `--out`, `--browser-path`); there is no `checker/package.json`; verify `node checker/run.mjs --help` prints usage and `npm ci` at the root succeeds.
- [x] 1.2 Add the static server and the build step (`npm run build` in the target); verify the unit test that serves a fixture directory and fetches `/` passes. Code carries English comments/JSDoc.

## 2. Fixtures and checks

- [x] 2.1 Add fixtures `checker/fixtures/good-button` and `checker/fixtures/div-button` implementing the demo page contract; verify both open in a browser and counters respond to the mouse.
- [x] 2.2 Implement `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space`; verify the self-test: good fixture passes all four, div fixture fails `focus-reachable` with the "not reachable by Tab" reason.
- [x] 2.3 Implement `disabled-inert`, `no-form-submit`, `a11y-scan`, `build`; verify self-tests for each pass on the good fixture and fail on a purpose-built broken fixture.
- [x] 2.4 Report `visual-reference` as `not-run` without a reference; verify the self-test shows `not-run` and exit code unaffected.

## 3. Report and exit codes

- [x] 3.1 Implement `report.json` and `report.md` (SHA, dirty flag, command, timestamps, checks, verdict, limits statement); verify a self-test validates the JSON against its schema and that `report.md` mentions the limits.
- [x] 3.2 Implement exit codes 0/1/2 and environment-error handling; verify self-tests: good fixture exits 0, div fixture exits 1, unreachable browser path exits 2 with no check marked `failed`.
- [x] 3.3 Add root script `check:acceptance` and write `docs/checker.md` (command, exit codes, checks table, report example, limits, shared root dependencies and how they are protected); verify the documented command runs as written against the fixture.
