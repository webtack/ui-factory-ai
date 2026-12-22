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

| | Defective (`div` button) | Corrected (native `<button>`) |
| --- | --- | --- |
| Source SHA | `c018f872afa5699951589e29ca191709fe80aa19` (`demo/defect`) | `8e731a5e27b5197f4e639653a5c4c2fe8e04d9f2` (`HEAD`) |
| Verified SHA | `f56dbfe77f19ab1e6009aebfcb2745f16c138fd3` | `651535593dde24db28e0fa720a3c9b449d9516ea` |
| Command | `node checker/run.mjs --component button --target . --out <repo>/runs/run-20261222-150748-a5e665/attempts/1/report` | `node checker/run.mjs --component button --target . --out <repo>/runs/run-20261222-150748-a5e665/attempts/2/report` |
| Checker exit code | 1 | 0 |
| Verdict | failed | passed |
| Failed checks | `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space` | none |
| Checker manifest hash | `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52` | `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52` |
| Path | `evidence/attempts/1/` | `evidence/attempts/2/` |

Both attempts used the same checker snapshot: manifest hash `f3658ab5c91d0d06211942c02e963a56b68970ec6dc741cf497fb20080d3ca52`. The run ended as `passed-awaiting-human`: it is not accepted, a human decides.

## Evidence

- Summary (SHA to verdict): `evidence/demo.md`
- Defective attempt: `evidence/attempts/1/` (`sha.txt`, `report/report.md`, `report/report.json`, `checker.log`, `isolation-record.json`)
- Corrected attempt: `evidence/attempts/2/` (the same files)
- Run record: `evidence/run.json`, `events.jsonl`, `card.json`, `approval.json` in the same directory
- Self-assessment: `factory-assessment.md` (all 35 principles scored, with evidence and limits)

## How to reproduce

Requires Node.js 22.12 or newer and git. Details: `docs/demo.md`.

```
git clone <fork-url> ui-factory
cd ui-factory
git fetch origin demo/defect:demo/defect
npm install
npx playwright install chromium
npm run demo -- --overwrite
```

Expected: attempt 1 `failed (checker exit 1)`, attempt 2 `passed (checker exit 0)`, run status `passed-awaiting-human`, and the final line `Demo OK`. SHAs and the run id differ on your machine; the checker manifest hash is the same for both attempts.

## Limits (see `factory-assessment.md`)

- The defect is seeded; the recorded demo run uses the `stub` executor, so no model was called. A run with the `claude` executor is not committed; it is shown in the video demo.
- There is no time limit on a run, only attempts and, with `claude`, a budget.
- The checker does not compare screenshots (there is no reference-image mechanism).
- No automated check verifies the order's free-text instruction; a human does.
- No independent reviewer role; isolation is detection, not a container or sandbox; the executor CLI holds its own model credential.
- Automated accessibility checks do not prove full accessibility.

## Video demo

`<MP4 or HTTPS link>`, about 2.5 minutes: the task, the control and independence, the rejected defect, the corrected version, the working component, acceptance. Script: `docs/video-script.md`. Timestamps: rejection `<mm:ss>`, corrected version `<mm:ss>`, human decision boundary `<mm:ss>`.
