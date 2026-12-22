# Acceptance report

**Verdict:** failed (exit code 1)

Checks failed — rejected, back to the executor.

- Component: button
- Commit: 61c92b1735ef3a09d8517c1b0c6f55b2a116949f
- Command: `node checker/run.mjs --component button --target /private/var/folders/99/f7lgk6ws4dx7cqhxbm9w1v6c0000gn/T/factory-ws-hAussc/workspace --out /Users/ruslan/Documents/AI/Crash_Course/ui-factory-3/runs/run-20261222-070729-1f0d1b/attempts/1/report`
- Started: 2026-12-22T07:07:29.829Z
- Finished: 2026-12-22T07:07:31.156Z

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
| `a11y-scan` | passed |  |

## Limits

Automated checks, including axe-core, cover only a subset of accessibility problems and do not prove full accessibility. Checks were run in Chromium only. A check marked not-run was not executed and is not a pass. Passing checks mean "awaiting human acceptance", never "published".
