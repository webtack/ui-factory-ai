# Acceptance checker

The checker (`checker/`) decides with code, not with a model's opinion, whether a built component (today only the Button, component id `button`) can be accepted. It builds the project, serves the static output, drives the demo page in a real Chromium browser (real `Tab`, `Enter`, `Space` and mouse events) and writes a report tied to the verified commit. A passing run means "checks passed, awaiting human acceptance", never "published".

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
| `--component <id>` | Component whose checks run (default `button`). An unknown component, or a folder without checks, ends the run with exit code 2. |
| `--target <dir>` | Project to verify (default: current directory). |
| `--dist <dir>` | Serve a prebuilt directory and skip the build (the `build` check is then `not-run`). |
| `--out <dir>` | Report directory (default `./acceptance-report`). |
| `--browser-path <file>` | Use this Chromium executable instead of Playwright's own. |

Example against the bundled fixture, without a build:

```
node checker/run.mjs --component button --target checker/components/button/fixtures/good-button --dist checker/components/button/fixtures/good-button --out /tmp/report
```

### Progress lines

While it runs, the checker prints one line to stdout when a check starts (`running`) and one when it has a result (`passed`, `failed` or `not-run`), each as `@@check` followed by JSON with `id`, `status` and `reason`:

```
@@check {"id":"build","status":"running","reason":null}
@@check {"id":"build","status":"passed","reason":null}
@@check {"id":"focus-reachable","status":"running","reason":null}
@@check {"id":"focus-reachable","status":"passed","reason":null}
```

A check that never starts (the build with `--dist`, the browser checks after a failed build) has a result line only. The lines only report progress: `report.json` and the exit code stay the only source of the verdict, and the report can differ (after an environment error every check is `not-run`). The output of the target's build is not forwarded, so the target cannot print such a line.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Every executed check passed. |
| `1` | At least one check failed. |
| `2` | The checker could not run (browser cannot start, target cannot be served, unknown component, report cannot be written). No check is reported as `failed` in this case. |

## Components

The checker is organised by component. Each supported component has a folder:

```
checker/components/<id>/
  component.json   id, label and source (the component's source file)
  checks.mjs       imports the check files and lists them in CHECKS
  checks/<check>.mjs  one browser check per file, named by the check's id
  fixtures/        purpose-built pages used by the self-tests
  test/            self-tests of the component's checks
```

A component is **supported** when its folder has a valid `component.json` (the `id` equals the folder name, the `label` and the `source` are not empty) and a `checks.mjs` that lists at least one check, each defined in the file `checks/<check>.mjs` of that folder that carries the check's id (a missing file or another id in it makes the component unsupported). There is no other list: the folder layout is the registry, and the factory controller reads it to decide which components a requirement card may name. "Supported" means "has the checks in its folder", not that the checks are complete. `source` is the repository path of the component's source file, for example `"source": "src/button/Button.tsx"`; a declaration without it is not supported (the checker names the missing field), and the controller returns it in `GET /components` so the panel can show where the component lives. Today only `button` exists.

A run executes `build`, the checks of the selected component, the shared check `a11y-scan`. The shared checks have one file each too, in `checker/lib/checks/`; `checker/lib/checks.mjs` lists the shared browser checks, and `build.mjs` also holds the function that runs the build. Every check has an id and a title that states what is verified; the factory shows these titles on the requirement card and in the executor's task. Checks of other components never run, and `report.json` and `report.md` name the component that was checked. The component always comes from the caller (`--component`, or the controller's approved card), never from reading card text.

### Adding a check

The `button` component keeps the demo page's test ids in `ids.mjs`, and the checks of all components share the page helpers in `checker/lib/helpers.mjs`. A check file is self-contained: it holds everything that check does, so a person who opens it reads that check only.

```js
// checker/components/button/checks/has-label.mjs
import { CheckFailure, pass, sel } from '../../../lib/helpers.mjs';
import { IDS } from '../ids.mjs';

export default {
  id: 'has-label',
  title: 'Button has a text label',
  async run({ page }) {
    const text = await page.locator(sel(IDS.button)).textContent();
    if (!text?.trim()) throw new CheckFailure('The button has no text');
    return pass();
  },
};
```

Then import it in `checks.mjs` and add the name to `CHECKS`, whose order is the report order:

```js
import hasLabel from './checks/has-label.mjs';

export const CHECKS = [focusReachable, hasLabel];
```

The factory controller cannot import checker modules, so it reads these files as text. Keep the `import name from './checks/<check>.mjs';` form, list only imported names in the array, and write `id` and `title` next to each other as plain string literals.

To add a component, add a folder `checker/components/<id>/` with the files above; no card, schema or panel change is needed. This is a change of the checker, so the checker digest changes and a run needs a new approval.

The checker takes no ordered values: it has no option for a label, colours or size, and it does not verify a particular one. The order's free-text instruction never reaches the checker; the person who accepts a run verifies it.

## Checks

The `button` checks use the `data-testid` values of the demo page contract (see [button.md](button.md)). Each browser check runs on a fresh page, so one failure does not hide the others.

| Check | Fails when |
| --- | --- |
| `build` | `npm run build` of the target exits non-zero (the browser checks are then `not-run`). |
| `focus-reachable` (button) | The save button does not become the active element through `Tab` presses alone. |
| `focus-visible` (button) | Keyboard focus changes none of the outline, box-shadow or border. |
| `activate-enter` (button) | One `Enter` press does not change the counter by exactly one. |
| `activate-space` (button) | One `Space` press does not change the counter by exactly one. |
| `disabled-inert` (button) | A mouse click on the disabled button changes its counter, or it receives focus through `Tab`. |
| `no-form-submit` (button) | The button, moved into a form, submits it when activated. |
| `a11y-scan` (shared) | axe-core reports a serious or critical violation on the demo page. |

The checker has no contrast check of its own. axe-core's colour-contrast rule is part of `a11y-scan`, so an unreadable pair that axe-core detects still fails the run.

## Report

`report.json` and `report.md` are written on every run, whatever the exit code. Example `report.json` (shortened):

```json
{
  "verdict": "passed",
  "exitCode": 0,
  "component": "button",
  "commit": { "sha": "4b835ae…", "dirty": false },
  "command": "node checker/run.mjs --target .",
  "startedAt": "2026-12-21T18:00:00.000Z",
  "finishedAt": "2026-12-21T18:00:04.000Z",
  "checks": [
    { "id": "build", "status": "passed", "reason": null },
    { "id": "focus-reachable", "status": "passed", "reason": null },
    { "id": "a11y-scan", "status": "passed", "reason": null }
  ],
  "limits": "Automated checks, including axe-core, cover only a subset of …"
}
```

`verdict` is `passed`, `failed` or `error` and always matches the exit code. `commit.dirty` says whether the working tree had uncommitted changes; refusing dirty runs is the job of the factory controller, not of the checker.

## What the checks do not prove

The checker does not compare screenshots: there is no reference-image mechanism, so no visual check exists and none is reported. A check that could not execute (for example the browser checks after a failed build) is reported as `not-run`, and `not-run` is never a pass.

Automated checks, including axe-core, cover only a subset of accessibility problems and do not prove full accessibility (screen-reader behaviour, zoom, high-contrast modes and many other cases are not covered). Only Chromium is used. Every report repeats this statement, and a human still decides on acceptance.

## Self-tests

The checker is tested against fixtures in `checker/components/button/fixtures/`: `good-button` (correct), `div-button` (a `div` that imitates a button and cannot be reached with `Tab`), and four purpose-built broken pages for the behaviour checks.

```
npm run test:checker
```

The self-tests of the shared code (report, server, arguments, component loading) are in `checker/test/`; those of a component's checks are in `checker/components/<id>/test/`.
