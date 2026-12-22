# Seeded defect demo

> **Seeded defect.** The defective button (a `div` with a click handler, no keyboard support) was written by hand on the branch `demo/defect` and injected by a scripted stub executor. It is not an agent mistake. The checker and its snapshot are the real ones in both attempts.

Run `run-20261222-150748-a5e665`, final status `passed-awaiting-human`. The demo never accepts a run: a human decides.
Command: `npm run demo -- --overwrite`

## Attempt 1: Defective version (div button)

- Source: `demo/defect` @ `c018f872afa5699951589e29ca191709fe80aa19`
- Verified commit: `f56dbfe77f19ab1e6009aebfcb2745f16c138fd3`
- Checker command: `node checker/run.mjs --component button --target . --out <repo>/runs/run-20261222-150748-a5e665/attempts/1/report`
- Checker exit code: 1
- Verdict: failed
- Failed checks: `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space`
- Checks not run: none
- Checker manifest hash: `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52`
- Records: `attempts/1/report/report.md`, `attempts/1/report/report.json`, `attempts/1/isolation-record.json`, `attempts/1/checker.log`, `attempts/1/diff.patch`

## Attempt 2: Corrected version (native button)

- Source: `HEAD` @ `8e731a5e27b5197f4e639653a5c4c2fe8e04d9f2`
- Verified commit: `651535593dde24db28e0fa720a3c9b449d9516ea`
- Checker command: `node checker/run.mjs --component button --target . --out <repo>/runs/run-20261222-150748-a5e665/attempts/2/report`
- Checker exit code: 0
- Verdict: passed
- Failed checks: none
- Checks not run: none
- Checker manifest hash: `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52`
- Records: `attempts/2/report/report.md`, `attempts/2/report/report.json`, `attempts/2/isolation-record.json`, `attempts/2/checker.log`, `attempts/2/diff.patch`

The automated checks do not prove full accessibility, and the checker does not compare screenshots.
