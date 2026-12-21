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
| `--params <json>` | Parameters of the component as a JSON object (see [Parameters](#parameters)). An omitted parameter takes its declared default. Invalid params end the run with exit code 2. |
| `--target <dir>` | Project to verify (default: current directory). |
| `--dist <dir>` | Serve a prebuilt directory and skip the build (the `build` check is then `not-run`). |
| `--out <dir>` | Report directory (default `./acceptance-report`). |
| `--browser-path <file>` | Use this Chromium executable instead of Playwright's own. |

Example against the bundled fixture, without a build:

```
node checker/run.mjs --component button --target checker/components/button/fixtures/good-button --dist checker/components/button/fixtures/good-button --out /tmp/report
```

Example with params: the fixture `low-contrast` renders a white text on a yellow background exactly as ordered, so `param-background` and `param-color` pass and `param-contrast` fails (exit code 1):

```
node checker/run.mjs --component button --params '{"background":"yellow","color":"white"}' --target checker/components/button/fixtures/low-contrast --dist checker/components/button/fixtures/low-contrast --out /tmp/report
```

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
  component.json   id, label, source (the component's source file) and, optionally, the declared parameters (see Parameters)
  checks.mjs       exports CHECKS, the component's browser checks
  fixtures/        purpose-built pages used by the self-tests
  test/            self-tests of the component's checks
```

A component is **supported** when its folder has a valid `component.json` (the `id` equals the folder name, the `label` and the `source` are not empty) and a `checks.mjs` that exports at least one check. There is no other list: the folder layout is the registry, and the factory controller reads it to decide which components a requirement card may name. "Supported" means "has the checks in its folder", not that the checks are complete. `source` is the repository path of the component's source file, for example `"source": "src/button/Button.tsx"`; a declaration without it is not supported (the checker names the missing field), and the controller returns it in `GET /components` so the panel can show where the component lives. Today only `button` exists.

A run executes `build`, the checks of the selected component, the shared check `a11y-scan` (defined, like `build`, in `checker/lib/checks.mjs`). Every check has an id and a title that states what is verified; the factory shows these titles on the requirement card and in the executor's task. Checks of other components never run, and `report.json` and `report.md` name the component that was checked. The component always comes from the caller (`--component`, or the controller's approved card), never from reading card text.

To add a component, add a folder `checker/components/<id>/` with the files above; no card, schema or panel change is needed. This is a change of the checker, so the checker digest changes and a run needs a new approval.

## Parameters

A component may declare parameters in `component.json`: `params` (each with a `default`), `palettes` and `sizes`. The checker owns this declaration; the controller, the panel and the checks all read it from here, so there is one list of colours and sizes. `button` declares:

| Parameter | Values | Default |
| --- | --- | --- |
| `text` | free text, 1 to 40 characters | `Зберегти` |
| `background` | palette colour id: `white` (#ffffff), `navy` (#1d3557), `red` (#b00020), `yellow` (#ffd60a) | `navy` |
| `color` (text colour) | the same palette | `white` |
| `size` | `small` (14px), `normal` (16px), `xl` (24px) | `normal` |

The params come from the caller with `--params`, as the component does with `--component`; the checker never reads a requirement card. Only declared parameters are accepted, so an unknown parameter, an empty or over-long text, a colour id outside the palette or an unknown size ends the run with exit code 2 and no check is reported as passed or failed. Omitted parameters take their defaults, so the five parameter checks run on **every** `button` run (a run without `--params` verifies the default button). The report lists the effective params, defaults included.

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
| `param-text` (button) | The enabled button's accessible name is not the ordered text. |
| `param-background` (button) | The computed background colour is not the ordered colour. |
| `param-color` (button) | The computed text colour is not the ordered colour. |
| `param-size` (button) | The computed font size is not the ordered size's (14px, 16px or 24px). |
| `param-contrast` (button) | The WCAG contrast ratio of the colours the browser **renders** (not the ordered ids) is below 4.5:1. |
| `a11y-scan` (shared) | axe-core reports a serious or critical violation on the demo page. |

The `param-*` checks compare computed styles with the palette values, each on its own page, and report the expected and the actual value on failure. `param-contrast` uses the WCAG relative-luminance formula, `(L1 + 0.05) / (L2 + 0.05)` with L1 the lighter colour, on the rendered text colour and the rendered background (a translucent colour is composited first). The threshold is 4.5:1 for every size, one simple rule; `xl` would qualify as large text with 3:1, but the stricter rule keeps the check and its report simple. A pair that fails it fails the run even when the ordered colours were rendered exactly: for example white text on a yellow background. axe-core's own colour-contrast rule flags such a pair independently, so `a11y-scan` fails as well. Only the enabled button is checked; the disabled one looks different on purpose.

## Report

`report.json` and `report.md` are written on every run, whatever the exit code. Example `report.json` (shortened):

```json
{
  "verdict": "passed",
  "exitCode": 0,
  "component": "button",
  "commit": { "sha": "4b835ae…", "dirty": false },
  "command": "node checker/run.mjs --target .",
  "params": { "text": "Зберегти", "background": "navy", "color": "white", "size": "normal" },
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

Automated checks, including axe-core, cover only a subset of accessibility problems and do not prove full accessibility (screen-reader behaviour, zoom, high-contrast modes and many other cases are not covered). Only Chromium is used. The parameter and contrast checks cover the rendered text, colour pair and font size of one button on the demo page; they do not prove full accessibility, and a report that checked params says so. Every report repeats this statement, and a human still decides on acceptance.

## Self-tests

The checker is tested against fixtures in `checker/components/button/fixtures/`: `good-button` (correct; it renders the params of a `params.json` the test places next to it, the defaults otherwise), `div-button` (a `div` that imitates a button and cannot be reached with `Tab`), four purpose-built broken pages for the behaviour checks, and `wrong-background`, `wrong-color`, `wrong-size`, `wrong-text` (each renders the defaults with one wrong value) and `low-contrast` (yellow background, white text, rendered exactly as ordered) for the parameter checks.

```
npm run test:checker
```

The self-tests of the shared code (report, server, arguments, component loading) are in `checker/test/`; those of a component's checks are in `checker/components/<id>/test/`.
