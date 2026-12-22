# Acceptance report

**Verdict:** failed (exit code 1)

Checks failed — rejected, back to the executor.

- Component: button
- Commit: f98f869bc0a193db00ad496777c03f3f21611f0a
- Command: `node checker/run.mjs --component button --target <tmp>/factory-ws-12xlwS/workspace --out <repo>/runs/run-20261222-154314-f2adae/attempts/1/report`
- Started: 2026-12-22T15:43:14.658Z
- Finished: 2026-12-22T15:43:15.652Z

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
