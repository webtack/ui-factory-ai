# Seeded defect demo

> **Seeded defect.** The defective button (a `div` with a click handler, no keyboard support) was written by hand on the branch `demo/defect` and injected by a scripted stub executor. It is not an agent mistake. The checker and its snapshot are the real ones in both attempts.

Run `run-20261222-120758-b510af`, final status `passed-awaiting-human`. The demo never accepts a run: a human decides.
Command: `npm run demo`

## Attempt 1: Defective version (div button)

- Source: `demo/defect` @ `c018f872afa5699951589e29ca191709fe80aa19`
- Verified commit: `4a296238e5448e06dd9011b1d957dbe0b2ab42ea`
- Checker command: `node checker/run.mjs --component button --target . --out <repo>/runs/run-20261222-120758-b510af/attempts/1/report`
- Checker exit code: 1
- Verdict: failed
- Failed checks: `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space`
- Checks not run: none
- Checker manifest hash: `c08d52432b915da7b785dd2bcee14dfca7b7ce7d5ebba93033c4a346a1df6728`
- Records: `attempts/1/report/report.md`, `attempts/1/report/report.json`, `attempts/1/isolation-record.json`, `attempts/1/checker.log`, `attempts/1/diff.patch`

## Attempt 2: Corrected version (native button)

- Source: `HEAD` @ `12d367f6bf847caedbc5bfab8540509aee0538cb`
- Verified commit: `8f160e4a133605e58edc78436c40c1793077ba2d`
- Checker command: `node checker/run.mjs --component button --target . --out <repo>/runs/run-20261222-120758-b510af/attempts/2/report`
- Checker exit code: 0
- Verdict: passed
- Failed checks: none
- Checks not run: none
- Checker manifest hash: `c08d52432b915da7b785dd2bcee14dfca7b7ce7d5ebba93033c4a346a1df6728`
- Records: `attempts/2/report/report.md`, `attempts/2/report/report.json`, `attempts/2/isolation-record.json`, `attempts/2/checker.log`, `attempts/2/diff.patch`

The automated checks do not prove full accessibility, and the checker does not compare screenshots.
