# Acceptance report

**Verdict:** failed (exit code 1)

Checks failed — rejected, back to the executor.

- Component: button
- Commit: fc07db440421d8b0c62852bb00c828e2e4d90618
- Command: `node checker/run.mjs --component button --target /private/var/folders/99/f7lgk6ws4dx7cqhxbm9w1v6c0000gn/T/factory-ws-Z4l1x4/workspace --out /Users/ruslan/Documents/AI/Crash_Course/ui-factory-3/runs/run-20261221-215220-e515c6/attempts/1/report`
- Params checked: text = "Зберегти", background = "navy", color = "white", size = "normal"
- Started: 2026-12-21T21:52:21.269Z
- Finished: 2026-12-21T21:52:22.623Z

## Checks

| Check | Status | Reason |
| --- | --- | --- |
| `build` | passed |  |
| `focus-reachable` | failed | Button was not reachable by Tab within 20 presses |
| `focus-visible` | failed | Button was not reachable by Tab, so its focus style cannot be compared |
| `activate-enter` | failed | Cannot press Enter: the button is not reachable by Tab |
| `activate-space` | failed | Cannot press Space: the button is not reachable by Tab |
| `disabled-inert` | passed |  |
| `no-form-submit` | passed |  |
| `param-text` | failed | Ordered text "Зберегти" but the accessible name is - text: Зберегти |
| `param-background` | passed |  |
| `param-color` | passed |  |
| `param-size` | passed |  |
| `param-contrast` | passed |  |
| `a11y-scan` | passed |  |

## Limits

Automated checks, including axe-core, cover only a subset of accessibility problems and do not prove full accessibility. Checks were run in Chromium only. A check marked not-run was not executed and is not a pass. Passing checks mean "awaiting human acceptance", never "published". The parameter and contrast checks cover the rendered text, colour pair and font size of one button on the demo page; they do not prove full accessibility.
