# Factory self-assessment

**Project:** UI Component Factory. **Class of changes:** one UI component, an accessible Button (ordered with one optional free-text instruction that a human verifies; its behaviour and accessibility are verified by the checker).
**Scale:** `0` no mechanism, `1` works partially, `2` a failure was observed on a control defect, `н/з` not applicable. Scores are not averaged; a missing critical boundary is not offset by the rest.

## Summary

Six mechanisms really work and have evidence; many of the 35 principles are deliberately not implemented and are scored `0`.

| Mechanism | What it does | Evidence |
| --- | --- | --- |
| Approval gate | A human approves one card version by its hash; editing the card voids the approval. | `factory/core/approval.ts`, `factory/core/approval.test.ts`, `evidence/approval.json` |
| Independent checker | A Playwright and axe-core run on a built page; exact counter values, Tab focus, Enter/Space, disabled state, form safety. | `checker/`, [docs/checker.md](docs/checker.md), `openspec/specs/acceptance-checker/spec.md` |
| Isolation by snapshot and hash | The checker is exported read-only from a pinned commit, hashed, verified before and after the executor; a human-approved digest is a separate input. | `factory/isolation/`, `factory/isolation/tamper.test.ts`, [docs/isolation.md](docs/isolation.md), `evidence/attempts/1/isolation-record.json` |
| Controller and limits | A state machine decides transitions; the initial attempt plus two fixes, a run time limit, a per-run budget for the `claude` executor, a stop action; "done" from the executor changes nothing. | `factory/core/states.ts`, `factory/controller.ts`, `factory/controller.test.ts`, [docs/factory.md](docs/factory.md) |
| Evidence tied to SHA | The controller (not the executor) commits each attempt; the report SHA must equal the commit SHA. | `evidence/demo.md`, `evidence/attempts/1/sha.txt`, `evidence/attempts/2/sha.txt`, `evidence/attempts/1/report/report.json`, `evidence/attempts/2/report/report.json` |
| Human acceptance | A passing run ends as `passed-awaiting-human`; acceptance is a separate explicit action. | `factory/controller.ts`, [docs/factory.md](docs/factory.md), `evidence/run.json` |

**The control defect (seeded, not an agent mistake).** A `div` with a click handler (branch `demo/defect`) reacts to the mouse but cannot be reached by `Tab`. The checker rejected it (exit 1; failed `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space`; the build, the disabled check, the form check and the axe scan passed). The native `<button>` (`HEAD`) passed the same checker (exit 0). Both attempts recorded the same checker manifest hash. See [docs/README.md](docs/README.md#seeded-defect-demo). Reproduce with `npm run demo -- --overwrite`.

**The factory giving up.** In the seeded defect mode (`npm run factory -- serve --seed-defect`, or `run --yes --seed-defect`) the stub puts the same defect into every attempt: three attempts are rejected and the run ends as `handed-to-human`. Observed with the real checker: exit 1 three times. The panel labels such runs `Seeded defect`, so they cannot be taken for real failures. See [docs/factory.md](docs/factory.md#seeded-defect-mode).

The recorded run (summary `evidence/demo.md`):

| | Defective (`div` button) | Corrected (native `<button>`) |
| --- | --- | --- |
| Source | branch `demo/defect` | `HEAD` |
| Command | `npm run demo -- --overwrite` (one run, both attempts) | the same |
| Checker exit code | 1 | 0 |
| Verdict | failed | passed |
| Failed checks | `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space` | none |
| Path | `evidence/attempts/1/` | `evidence/attempts/2/` |

The commit SHAs, checker commands and checker manifest hash of the recorded run are in `evidence/demo.md`.

## 1. Intent

| # | Score | Evidence and note |
| --- | --- | --- |
| 1.1 Human approves the requirement | 2 | Editing the card after approval returns the run to `awaiting-approval`, and a stale hash is refused: `factory/core/approval.test.ts` ("returns to awaiting-approval when the card is edited after approval", "refuses to approve a stale hash"). Recorded approval: `evidence/approval.json`. |
| 1.2 Every requirement has a check | 1 | The card is a component and an optional instruction. The component's requirements are the checks in `openspec/specs/acceptance-checker/spec.md`, mapped by reading; removing a check is not detected automatically. The instruction has no automated check: the panel and the CLI say so, and a human verifies it before accepting. |
| 1.3 Plan depth depends on risk | 0 | One class of change, one plan shape. |

## 2. Context

| # | Score | Evidence and note |
| --- | --- | --- |
| 2.1 Decisions live in the repository | 1 | Requirements, specs, designs and run evidence are in the repository (`openspec/`, `docs/`, `evidence/`). A clean clone reproduced both verdicts (exit 1 for the `div` button, exit 0 for the native button, the same manifest hash); the steps are in [docs/README.md](docs/README.md#seeded-defect-demo). |
| 2.2 Limit context | 1 | `CLAUDE.md` links to one `docs/` page per area; the executor's prompt holds only the task (`task.md`) and, on a fix attempt, the failing check ids and reasons (`evidence/attempts/2/task.md`, `evidence/attempts/2/feedback.md`). Not measured. |
| 2.3 State outside the chat | 1 | `run.json` and `events.jsonl` hold the state (`evidence/run.json`). Interrupting and resuming a run is not implemented: a stopped run is final. |
| 2.4 Separate contexts | 0 | There is no reviewer role; the checker is code, not a second agent. |

## 3. Control

| # | Score | Evidence and note |
| --- | --- | --- |
| 3.1 A controller determines transitions | 2 | `factory/core/states.test.ts` ("rejects every transition that is not in the legal list", "does not let approved go straight to accepted"). In `evidence/run.json` attempt 1 the executor exited `0` yet the status was `rejected`. |
| 3.2 Cheap checks go first | 1 | The checker builds first; when the build fails, the browser checks are `not-run` (`checker/lib/main.mjs`). There is no paid reviewer to protect, and format and type checks are not part of the checker. |
| 3.3 Limit time, attempts and budget | 2 | Attempts: `factory/controller.test.ts` ("hands off after the initial attempt and two failed fixes"). Budget: required with the `claude` executor (the stub spends nothing), split over attempts. Time: 10 minutes per run by default; `factory/controller.test.ts` ("ends a hanging executor, runs no check and hands the run to a human", "ends a hanging checker, logs no further result and starts no other attempt"). Stop: `factory/controller.test.ts` ("ends a long-running executor process…"). The attempt limit was also observed on the control defect with the real checker (see "The factory giving up" above). |

## 4. Verification

| # | Score | Evidence and note |
| --- | --- | --- |
| 4.1 Exact values before model grading | 2 | The checker compares the demo counters exactly and uses no model. Rejection of the `div` button: `evidence/attempts/1/report/report.md`. |
| 4.2 Executor cannot modify the reference | 1 | The checker snapshot is read-only and hashed; a simulated tampering executor ends as `isolation-violation` (`factory/isolation/tamper.test.ts`). This is detection, not prevention, and it was not tried with a real executor. |
| 4.3 No report, no acceptance | 1 | A report whose SHA differs from the attempt SHA is marked `invalid` (`factory/controller.test.ts`, "marks an attempt invalid when the report SHA differs…"). A missing report is treated the same way (`factory/controller.ts`); this case has no test. |
| 4.4 Independent reviewer on a known bug | 0 | No reviewer role. |
| 4.5 A defect the unit tests do not see | 1 | The jsdom unit tests (`src/button/Button.test.tsx`) do not prove real keyboard behaviour; the browser checker covers it. The checker has five purpose-built broken fixtures (`checker/components/button/fixtures/`, `checker/components/button/test/checks.test.mjs`); the build check has none. Not shown against a defect that passes the unit tests. |
| 4.6 Agent can see the result in the product | 0 | The panel previews an attempt for the human (`docs/panel.md`); the executor has no such access. |
| 4.7 Maintainability check | 0 | No such check. |

## 5. Trust

| # | Score | Evidence and note |
| --- | --- | --- |
| 5.1 No private data, untrusted input and network in one role | 1 | The executor gets a scrubbed environment and no network domains by default (`factory/isolation/policy.ts`, `factory/isolation/policy.test.ts`). The `claude` executor gets file tools only (no shell, no MCP server; `factory/executors/claude.ts`). The Claude Code CLI holds its own model token, so this is partial. |
| 5.2 Access to a control file is denied | 1 | The policy denies `runs/` and the checker is absent from the workspace (`docs/isolation.md`). The settings are enforced by Claude Code, not verified by this project, and no real executor attempt at reading them was recorded. |
| 5.3 Author cannot approve own release | 1 | The executor cannot accept a run; only a human action records `accepted` (`factory/controller.ts`). The approval is bound to a card hash, not to a SHA, and one person plays both roles in this project. |
| 5.4 CI config, hooks and dependencies reviewed separately | 0 | The digest covers `package.json`, the lockfile and the Playwright and axe-core packages, but there is no CI and no separate review. |

## 6. Transparency

| # | Score | Evidence and note |
| --- | --- | --- |
| 6.1 Record ID, time, role and status | 1 | `evidence/events.jsonl` and `evidence/run.json` record run id, attempts, timestamps and statuses. The role is implicit, not recorded. |
| 6.2 Trace a requirement to diff, test and verdict | 0 | `evidence/demo.md` maps SHA to verdict, but card requirements have no IDs, so tracing is by hand. |
| 6.3 Failed attempts in the cost | 1 | Each attempt records the executor's cost estimate, rejected ones included (`factory/controller.test.ts`, "keeps the usage of rejected attempts"), and the panel totals them per run (`panel/src/CostSummary.tsx`). There is no total across runs or cost per accepted change, and the run in `evidence/` uses the `stub`, which spends nothing. |
| 6.4 Show acceptance, rejections, time, rollbacks | 0 | The panel lists the stored runs with their attempts and status (`Runs` page) and shows the time of one run; no aggregates, and rollbacks are not recorded. |

## 7. Autonomy

| # | Score | Evidence and note |
| --- | --- | --- |
| 7.1 A level per change type | 1 | One change class with one fixed level: every result waits for a human (`passed-awaiting-human`). No mixed diffs are handled. |
| 7.2 Rollback rehearsed, owner of signals | 0 | A rollback would be a `git revert` by the repository owner; it was never rehearsed. |
| 7.3 CI flakiness measured | н/з | The checks run as local commands (`package.json`) and from the controller; no CI service runs them, so there is no CI flakiness to measure. The repeat-run stability of the local checker was not measured either. |

## 8. People

| # | Score | Evidence and note |
| --- | --- | --- |
| 8.1 Review-queue limit | н/з | A single-person coursework project with one active run at a time (`docs/factory.md`); there is no queue. |
| 8.2 Another engineer explains the change | 0 | Not done. |
| 8.3 A mechanism and a person for each policy | 1 | The repository owner approves the card, accepts the result and decides on release (there is no automatic release); card approval and acceptance are described in [docs/factory.md](docs/factory.md), the approval of the checker digest in [docs/isolation.md](docs/isolation.md). One person fills every role. |

## 9. Evolution

| # | Score | Evidence and note |
| --- | --- | --- |
| 9.1 Trial a factory change on a fixed task set | 0 | Not done. |
| 9.2 A recurring defect becomes a regression test | 0 | The `div` button is a seeded defect kept as a fixture (`checker/components/button/fixtures/div-button`), but no real recurring defect has been observed. |
| 9.3 Disable a mechanism and see what is missed | 1 | Four of the broken fixtures each fail exactly one check, and the `div` button fails the keyboard checks, which shows what would be missed without them (`checker/components/button/test/checks.test.mjs`). The whole-mechanism removal was not tried. |
| 9.4 Contract separate from the stack | 0 | The checker targets one React and Vite demo page. |

## Limits and not implemented

- **The defect is seeded.** It was written by hand and injected by a scripted stub executor. No real agent made this mistake. The video demo shows both executors: the scripted `stub`, including the seeded defect mode in the panel, and the real `claude`. The run in `evidence/` uses the `stub`.
- **No visual comparison.** The checker does not compare screenshots: there is no reference-image mechanism, so no visual check exists and none is reported.
- **The instruction is not verified automatically.** A run can pass every check without doing what the order's free text asked. The default `stub` executor cannot act on it, so an instruction is refused with it, and a run whose executor changed nothing in the component (a README does not count) is handed to a human unchecked; that a file changed does not show the instruction was followed. A human compares the result with the instruction before accepting.
- **No independent reviewer role** and no second model.
- **Isolation is detection, not a sandbox.** The executor and the checker share one operating-system user, host and `node_modules`. `chmod` can be undone by that user; the manifest makes tampering visible afterwards. It does not cover browser binaries, Node or the operating system. There is no container or separate OS user.
- **The executor CLI holds its own model credential**, so "no secrets" is not absolute. The factory passes it `CLAUDE_CODE_OAUTH_TOKEN` and asks Claude Code to strip it from subprocesses. The permission and sandbox settings are enforced by Claude Code and are not verified here.
- **Automated accessibility checks do not prove accessibility.** axe-core covers a subset of problems; Chromium only; no screen-reader, zoom or high-contrast checks.
- **Platform.** Process-group stopping works on macOS and Linux only; Windows is not supported. One run at a time.
- **Acceptance is human.** The demo never records a decision; the run in the evidence was accepted afterwards by a separate human `decide` command (`evidence/run.json`).
