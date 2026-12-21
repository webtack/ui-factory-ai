# Acceptance checker

The checker (`checker/`) decides with code, not with a model's opinion, whether a built Save button can be accepted. It builds the project, serves the static output, drives the demo page in a real Chromium browser (real `Tab`, `Enter`, `Space` and mouse events) and writes a report tied to the verified commit. A passing run means "checks passed, awaiting human acceptance", never "published".

## Setup

The checker uses Playwright and axe-core from the root `package.json` (devDependencies); `checker/` has no `package.json` or `node_modules` of its own:

```
npm ci
npx playwright install chromium   # once, if Chromium is not installed yet
```

Because the dependencies are shared, protecting the checker from the executor agent relies on detection, not on a separate install: a hash manifest of `checker/`, the lockfile and the installed checker dependencies is verified before and after the executor runs (see [isolation.md](isolation.md)). Separation under the same OS user is not a sandbox. Browser binaries, Node and the operating system are not covered by the manifest.

## Running

From the repository root:

```
npm run check:acceptance
```

This runs `node checker/run.mjs --target .`: it executes `npm run build` in the target, serves `dist/` on a random local port and runs every check. The report is written to `acceptance-report/` (git-ignored).

Options of `node checker/run.mjs`:

| Option | Meaning |
| --- | --- |
| `--target <dir>` | Project to verify (default: current directory). |
| `--dist <dir>` | Serve a prebuilt directory and skip the build (the `build` check is then `not-run`). |
| `--out <dir>` | Report directory (default `./acceptance-report`). |
| `--browser-path <file>` | Use this Chromium executable instead of Playwright's own. |

Example against the bundled fixture, without a build:

```
node checker/run.mjs --target checker/fixtures/good-button --dist checker/fixtures/good-button --out /tmp/report
```

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Every executed check passed. |
| `1` | At least one check failed. |
| `2` | The checker could not run (browser cannot start, target cannot be served, report cannot be written). No check is reported as `failed` in this case. |

## Checks

The checks use the `data-testid` values of the demo page contract (see [button.md](button.md)). Each browser check runs on a fresh page, so one failure does not hide the others.

| Check | Fails when |
| --- | --- |
| `build` | `npm run build` of the target exits non-zero (the browser checks are then `not-run`). |
| `focus-reachable` | The save button does not become the active element through `Tab` presses alone. |
| `focus-visible` | Keyboard focus changes none of the outline, box-shadow or border. |
| `activate-enter` | One `Enter` press does not change the counter by exactly one. |
| `activate-space` | One `Space` press does not change the counter by exactly one. |
| `disabled-inert` | A mouse click on the disabled button changes its counter, or it receives focus through `Tab`. |
| `no-form-submit` | The button, moved into a form, submits it when activated. |
| `a11y-scan` | axe-core reports a serious or critical violation on the demo page. |
| `visual-reference` | Always `not-run` for now: no reference image is supported, and `not-run` is never a pass. |

## Report

`report.json` and `report.md` are written on every run, whatever the exit code. Example `report.json` (shortened):

```json
{
  "verdict": "passed",
  "exitCode": 0,
  "commit": { "sha": "4b835ae…", "dirty": false },
  "command": "node checker/run.mjs --target .",
  "startedAt": "2026-12-21T18:00:00.000Z",
  "finishedAt": "2026-12-21T18:00:04.000Z",
  "checks": [
    { "id": "build", "status": "passed", "reason": null },
    { "id": "focus-reachable", "status": "passed", "reason": null },
    { "id": "visual-reference", "status": "not-run", "reason": "No visual reference image was provided" }
  ],
  "limits": "Automated checks, including axe-core, cover only a subset of …"
}
```

`verdict` is `passed`, `failed` or `error` and always matches the exit code. `commit.dirty` says whether the working tree had uncommitted changes; refusing dirty runs is the job of the factory controller, not of the checker.

## What the checks do not prove

Automated checks, including axe-core, cover only a subset of accessibility problems and do not prove full accessibility (screen-reader behaviour, zoom, high-contrast modes and many other cases are not covered). Only Chromium is used. Every report repeats this statement, and a human still decides on acceptance.

## Self-tests

The checker is tested against fixtures in `checker/fixtures/`: `good-button` (correct), `div-button` (a `div` that imitates a button and cannot be reached with `Tab`) and four purpose-built broken pages, one per check.

```
npm run test:checker
```
