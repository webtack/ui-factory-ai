# Acceptance report

**Verdict:** failed (exit code 1)

Checks failed — rejected, back to the executor.

- Commit: 851d2dedc8367fe929378d6c2f944aeb328fd559
- Command: `node checker/run.mjs --target /private/var/folders/99/f7lgk6ws4dx7cqhxbm9w1v6c0000gn/T/factory-ws-lkQ34a/workspace --out /Users/ruslan/Documents/AI/Crash_Course/ui-factory-3/runs/run-20261221-191157-96ee9c/attempts/1/report`
- Started: 2026-12-21T19:11:57.582Z
- Finished: 2026-12-21T19:11:58.926Z

## Checks

| Check | Status | Reason |
| --- | --- | --- |
| `build` | passed |  |
| `focus-reachable` | failed | Save button was not reachable by Tab within 20 presses |
| `focus-visible` | failed | Save button was not reachable by Tab, so its focus style cannot be compared |
| `activate-enter` | failed | Cannot press Enter: the button is not reachable by Tab |
| `activate-space` | failed | Cannot press Space: the button is not reachable by Tab |
| `disabled-inert` | passed |  |
| `no-form-submit` | passed |  |
| `a11y-scan` | passed |  |
| `visual-reference` | not-run | No visual reference image was provided |

## Limits

Automated checks, including axe-core, cover only a subset of accessibility problems and do not prove full accessibility. Checks were run in Chromium only. A check marked not-run was not executed and is not a pass. Passing checks mean "awaiting human acceptance", never "published".
