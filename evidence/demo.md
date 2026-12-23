# Seeded defect demo

> **Seeded defect.** The defective button (a `div` with a click handler, no keyboard support) was written by hand on the branch `demo/defect` and injected by a scripted stub executor. It is not an agent mistake. The checker and its snapshot are the real ones in both attempts.

Final status `passed-awaiting-human`. The demo never accepts a run: a human decides. After the demo, a human accepted this run with `npm run factory -- decide run-20261222-224124-3997e8 accept` (2026-12-23T00:15:44Z, recorded in `run.json` and `events.jsonl`); its status is now `accepted`.
Command: `npm run demo -- --overwrite`

## Attempt 1: Defective version (div button)

- Source: `demo/defect` @ `c018f872afa5699951589e29ca191709fe80aa19`
- Verified commit: `1416391489e6c1a913631a77c36c08379b849eee`
- Checker command: `node checker/run.mjs --component button --target . --out <repo>/runs/<run-id>/attempts/1/report`
- Checker exit code: 1
- Verdict: failed
- Failed checks: `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space`
- Checks not run: none
- Checker manifest hash: `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52`
- Records: `attempts/1/report/report.md`, `attempts/1/report/report.json`, `attempts/1/isolation-record.json`, `attempts/1/checker.log`, `attempts/1/diff.patch`

## Attempt 2: Corrected version (native button)

- Source: `HEAD` @ `8daff98b73c8f8d42265ae4cc36a79022083e38f`
- Verified commit: `1d45e773066066350c46491ca9fefcd996273be0`
- Checker command: `node checker/run.mjs --component button --target . --out <repo>/runs/<run-id>/attempts/2/report`
- Checker exit code: 0
- Verdict: passed
- Failed checks: none
- Checks not run: none
- Checker manifest hash: `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52`
- Records: `attempts/2/report/report.md`, `attempts/2/report/report.json`, `attempts/2/isolation-record.json`, `attempts/2/checker.log`, `attempts/2/diff.patch`

The automated checks do not prove full accessibility, and the checker does not compare screenshots.
