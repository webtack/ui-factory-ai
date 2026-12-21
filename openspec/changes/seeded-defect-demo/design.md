# Design

## Context

Task card UI-01 allows the defect to be introduced by hand into a test copy if the agent produces a correct button at once. The factory itself (controller, checker, isolation) is built by other changes; this change only composes them into a recorded scenario.

## Goals / Non-Goals

**Goals:**
- Two runs, two SHAs, one checker hash, verdicts that differ for the stated reason.
- One command that reproduces both from a clean clone.

**Non-Goals:**
- Making the real agent produce the defect; the defect is injected deliberately and the evidence says so.
- Covering other defect classes (modal focus trap, input error association).

## Decisions

- **Defect via a branch**, `demo/defect`, containing the `div` implementation; the corrected state is the main implementation. Alternative (patch file applied at runtime) rejected: a branch gives a stable SHA to cite.
- **Demo runner** `scripts/demo/run-demo.ts` uses the controller with the stub executor for repeatability: stub attempt 1 applies the defective version, stub attempt 2 applies the corrected version. A separate optional mode uses the real executor.
- **Evidence export** copies run directories into `evidence/` and writes `evidence/INDEX.md` mapping SHA to verdict, and states which defect was injected by hand.
- **Honesty:** the index and `docs/demo.md` state that the defect was seeded, as the task card permits.

## Risks / Trade-offs

- A stub-driven demo may look staged → the same flow is also shown with the real executor in the video, and the checker and snapshot are the real ones in both.
- Browser variability across machines → fixed Playwright version, Chromium only, documented.
