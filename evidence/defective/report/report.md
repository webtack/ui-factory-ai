# Acceptance report

**Verdict:** failed (exit code 1)

Checks failed — rejected, back to the executor.

- Component: button
- Commit: 367bfb6c0f428339687a956ab817f4562d9d63f4
- Command: `node checker/run.mjs --component button --target <tmp>/factory-ws-0jevIj/workspace --out <repo>/runs/run-20261222-085115-866c29/attempts/1/report`
- Started: 2026-12-22T08:51:15.893Z
- Finished: 2026-12-22T08:51:16.893Z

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
