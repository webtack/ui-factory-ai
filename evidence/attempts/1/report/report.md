# Acceptance report

**Verdict:** failed (exit code 1)

Checks failed — rejected, back to the executor.

- Component: button
- Commit: 1416391489e6c1a913631a77c36c08379b849eee
- Command: `node checker/run.mjs --component button --target <tmp>/factory-ws-778Va2/workspace --out <repo>/runs/run-20261222-224124-3997e8/attempts/1/report`
- Started: 2026-12-22T22:41:25.011Z
- Finished: 2026-12-22T22:41:26.013Z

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
