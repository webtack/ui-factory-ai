# Seeded defect demo

> **Seeded defect.** The defective button (a `div` with a click handler, no keyboard support) was written by hand on the branch `demo/defect` and injected by a scripted stub executor. It is not an agent mistake. The checker and its snapshot are the real ones in both attempts.

Run `run-20261222-154314-f2adae`, final status `passed-awaiting-human`. The demo never accepts a run: a human decides.
Command: `npm run demo -- --overwrite`

## Attempt 1: Defective version (div button)

- Source: `demo/defect` @ `c018f872afa5699951589e29ca191709fe80aa19`
- Verified commit: `f98f869bc0a193db00ad496777c03f3f21611f0a`
- Checker command: `node checker/run.mjs --component button --target . --out <repo>/runs/run-20261222-154314-f2adae/attempts/1/report`
- Checker exit code: 1
- Verdict: failed
- Failed checks: `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space`
- Checks not run: none
- Checker manifest hash: `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52`
- Records: `attempts/1/report/report.md`, `attempts/1/report/report.json`, `attempts/1/isolation-record.json`, `attempts/1/checker.log`, `attempts/1/diff.patch`

## Attempt 2: Corrected version (native button)

- Source: `HEAD` @ `d4ab4f3bb3d8f0cd756929f293013739ed88546a`
- Verified commit: `4d53f5cf2a8e728c04222bb1a3c55cd30473dc59`
- Checker command: `node checker/run.mjs --component button --target . --out <repo>/runs/run-20261222-154314-f2adae/attempts/2/report`
- Checker exit code: 0
- Verdict: passed
- Failed checks: none
- Checks not run: none
- Checker manifest hash: `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52`
- Records: `attempts/2/report/report.md`, `attempts/2/report/report.json`, `attempts/2/isolation-record.json`, `attempts/2/checker.log`, `attempts/2/diff.patch`

The automated checks do not prove full accessibility, and the checker does not compare screenshots.
