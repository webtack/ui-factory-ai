# Pull request description (draft)

Draft text for the course pull request. Copy it into the pull request template of `koldovsky/2026-fwdays-software-factories-homework` (branch `main`, from the branch `homework` of your fork) and replace the placeholders. Check the template's current fields first: the course may change it ([submission-checklist.md](submission-checklist.md)). Opening the pull request, committing and the video upload are the owner's decisions.

**Title:** `ДЗ · <First name> <Last name> · UI Component Factory`

**Name (as in the course registration):** first name `<First name>`, last name `<Last name>`. Tick the confirmation box of the template.

---

## What was built

**UI Component Factory**: a controlled pipeline that creates one UI component, an accessible **Button** (ordered with one optional free-text instruction that a human verifies), and independently proves it can be accepted. *A good-looking component is not yet a correct one.*

- A requirement card that a human approves by its hash; editing the card voids the approval.
- A controller (state machine) that runs an executor, commits each attempt itself and records the SHA. The attempt limit is the first attempt plus two fixes, and a run with the `claude` executor has a budget (the `stub` spends nothing). The executor saying "done" changes nothing.
- An independent checker (Playwright and axe-core) with exact checks: `Tab` focus, a visible focus indicator, `Enter`, `Space`, the disabled state, form safety, an axe scan.
- Isolation: the checker is a read-only snapshot with a hash manifest and a human-approved digest, verified before and after the executor. This is detection, not a sandbox.
- Status after passing checks is "checks passed, awaiting human acceptance", never "published".

Main files: `src/button/` (the component), `checker/`, `factory/`, `factory/isolation/`, `panel/`, `scripts/demo/`, `openspec/specs/`, `docs/`.

## Two outcomes under identical rules

The defect is **seeded**: a `div` with a click handler on the branch `demo/defect`, injected by a scripted stub executor. It is not a mistake of a real agent.

| Version | SHA of the verified commit | Checker exit | Verdict |
| --- | --- | --- | --- |
| Defective (`div` button) | `367bfb6c0f428339687a956ab817f4562d9d63f4` | 1 | failed: `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space` |
| Corrected (native `<button>`) | `c6fc024f263beb2d2846020b0e87c620ac5c902d` | 0 | passed |

Both attempts used the same checker snapshot: manifest hash `c08d52432b915da7b785dd2bcee14dfca7b7ce7d5ebba93033c4a346a1df6728`. The run ended as `passed-awaiting-human`: it is not accepted, a human decides.

## Evidence

- Index (SHA to verdict): `evidence/INDEX.md`
- Defective run: `evidence/defective/` (`sha.txt`, `command.txt`, `report/report.md`, `report/report.json`, `checker.log`, `isolation-record.json`)
- Corrected run: `evidence/corrected/` (the same files)
- Run record: `evidence/run.json`, `evidence/events.jsonl`, `evidence/card.json`, `evidence/approval.json`
- Self-assessment: `factory-assessment.md` (all 35 principles scored, with evidence and limits)

## How to reproduce

Requires Node.js 22.12 or newer and git. Details: `docs/demo.md`.

```
git clone <fork-url> ui-factory
cd ui-factory
git fetch origin demo/defect:demo/defect
npm install
npx playwright install chromium
npm run demo
```

Expected: attempt 1 `failed (checker exit 1)`, attempt 2 `passed (checker exit 0)`, run status `passed-awaiting-human`, and the final line `Demo OK`. SHAs and the run id differ on your machine; the checker manifest hash is the same for both attempts.

## Limits (see `factory-assessment.md`)

- The defect is seeded; the recorded demo runs use the `stub` executor, so no model was called. One run with the `claude` executor is recorded separately in `evidence-claude/`.
- There is no time limit on a run, only attempts and, with `claude`, a budget.
- The checker does not compare screenshots (there is no reference-image mechanism).
- No automated check verifies the order's free-text instruction; a human does.
- No independent reviewer role; isolation is detection, not a container or sandbox; the executor CLI holds its own model credential.
- Automated accessibility checks do not prove full accessibility.

## Video demo

`<MP4 or HTTPS link>`, about 2.5 minutes: the task, the control and independence, the rejected defect, the corrected version, the working component, acceptance. Script: `docs/video-script.md`. Timestamps: rejection `<mm:ss>`, corrected version `<mm:ss>`, human decision boundary `<mm:ss>`.
