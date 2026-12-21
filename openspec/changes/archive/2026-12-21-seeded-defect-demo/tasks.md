# Tasks

## 1. Defect and scripts

- [x] 1.1 Create branch `demo/defect` with the `div`-based button and record its SHA; verify in a browser that the mouse click increases the counter and `Tab` does not focus it.
- [x] 1.2 Implement `scripts/demo/run-demo.ts` running attempt 1 on the defective SHA and attempt 2 on the corrected SHA with the stub executor; verify the run statuses are `rejected` then `passed-awaiting-human` and the failure is `focus-reachable`.
- [x] 1.3 Add a check that the two attempts record identical checker manifest hashes; verify a test fails if the snapshot differs between attempts.

## 2. Evidence and docs

- [x] 2.1 Implement the evidence export and `evidence/INDEX.md` (SHA to verdict, seeded-defect statement); verify the bundle contains reports, commands, isolation records and hashes for both runs.
- [x] 2.2 Write `docs/demo.md` (clean-clone steps, expected output, how to read the evidence, how to run the real-executor variant); verify by following it in a fresh clone in a temporary directory.
- [ ] 2.3 Record the real-executor run of the corrected version as additional evidence if budget allows; verify its report and SHA are linked in `evidence/INDEX.md`. Skipped by owner decision (budget); not run.
