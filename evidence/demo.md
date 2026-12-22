# Seeded defect demo

> **Seeded defect.** The defective button (a `div` with a click handler, no keyboard support) was written by hand on the branch `demo/defect` and injected by a scripted stub executor. It is not an agent mistake. The checker and its snapshot are the real ones in both attempts.

Final status `passed-awaiting-human`. The demo never accepts a run: a human decides.
Command: `npm run demo -- --overwrite`

## Attempt 1: Defective version (div button)

- Source: `demo/defect` @ `c018f872afa5699951589e29ca191709fe80aa19`
- Verified commit: `d91126eb065ca78132cb17165aa8c05e55f14f8a`
- Checker command: `node checker/run.mjs --component button --target . --out <repo>/runs/<run-id>/attempts/1/report`
- Checker exit code: 1
- Verdict: failed
- Failed checks: `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space`
- Checks not run: none
- Checker manifest hash: `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52`
- Records: `attempts/1/report/report.md`, `attempts/1/report/report.json`, `attempts/1/isolation-record.json`, `attempts/1/checker.log`, `attempts/1/diff.patch`

## Attempt 2: Corrected version (native button)

- Source: `HEAD` @ `ac147f751615d9545be87c839b4eb6fa343f4e62`
- Verified commit: `0852968888052b0046579ee28de922c62ac26fc9`
- Checker command: `node checker/run.mjs --component button --target . --out <repo>/runs/<run-id>/attempts/2/report`
- Checker exit code: 0
- Verdict: passed
- Failed checks: none
- Checks not run: none
- Checker manifest hash: `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52`
- Records: `attempts/2/report/report.md`, `attempts/2/report/report.json`, `attempts/2/isolation-record.json`, `attempts/2/checker.log`, `attempts/2/diff.patch`

The automated checks do not prove full accessibility, and the checker does not compare screenshots.
