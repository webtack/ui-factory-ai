# Acceptance report

**Verdict:** failed (exit code 1)

Checks failed — rejected, back to the executor.

- Component: button
- Commit: f56dbfe77f19ab1e6009aebfcb2745f16c138fd3
- Command: `node checker/run.mjs --component button --target <tmp>/factory-ws-FXIvCp/workspace --out <repo>/runs/run-20261222-150748-a5e665/attempts/1/report`
- Started: 2026-12-22T15:07:49.307Z
- Finished: 2026-12-22T15:07:50.336Z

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
