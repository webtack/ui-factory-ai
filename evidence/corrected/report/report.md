# Acceptance report

**Verdict:** passed (exit code 0)

Checks passed — awaiting human acceptance.

- Component: button
- Commit: ed312eabbc4295c9a5fe7cba172d0720588ed51c
- Command: `node checker/run.mjs --component button --target /private/var/folders/99/f7lgk6ws4dx7cqhxbm9w1v6c0000gn/T/factory-ws-Z4l1x4/workspace --out /Users/ruslan/Documents/AI/Crash_Course/ui-factory-3/runs/run-20261221-215220-e515c6/attempts/2/report`
- Params checked: text = "Зберегти", background = "navy", color = "white", size = "normal"
- Started: 2026-12-21T21:52:22.931Z
- Finished: 2026-12-21T21:52:24.216Z

## Checks

| Check | Status | Reason |
| --- | --- | --- |
| `build` | passed |  |
| `focus-reachable` | passed |  |
| `focus-visible` | passed |  |
| `activate-enter` | passed |  |
| `activate-space` | passed |  |
| `disabled-inert` | passed |  |
| `no-form-submit` | passed |  |
| `param-text` | passed |  |
| `param-background` | passed |  |
| `param-color` | passed |  |
| `param-size` | passed |  |
| `param-contrast` | passed |  |
| `a11y-scan` | passed |  |

## Limits

Automated checks, including axe-core, cover only a subset of accessibility problems and do not prove full accessibility. Checks were run in Chromium only. A check marked not-run was not executed and is not a pass. Passing checks mean "awaiting human acceptance", never "published". The parameter and contrast checks cover the rendered text, colour pair and font size of one button on the demo page; they do not prove full accessibility.
