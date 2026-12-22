# Seeded defect demo

The demo shows the point of the project: the factory **rejects a good-looking but broken button and accepts a correct one, with the identical checker**. A button that looks right and reacts to the mouse is not yet a correct one.

> **Honesty note.** The defect is *seeded*: it was written by hand, as the task card allows, and a scripted stub executor injects it. It is not a mistake of a real agent. What is real: the checker, its read-only snapshot, the controller, the browser and the reports.

## What the demo does

One factory run with two attempts, both checked by the same checker snapshot:

| Attempt | Version | Expected result |
| --- | --- | --- |
| 1 | The branch `demo/defect`: the button is a `div` with a click handler. The mouse click increases the counter, but `Tab` never focuses it and `Enter`/`Space` do nothing. | The checker exits `1`; `focus-reachable` is `failed` (together with `focus-visible`, `activate-enter` and `activate-space`, which need focus first). Run status `rejected`. |
| 2 | The corrected version, `HEAD`: the native `<button>` of `src/button/`. | The checker exits `0`; every check in the report is `passed` (the report has no `visual-reference` check: screenshots are not compared). Run status `passed-awaiting-human`. |

Both versions are the button with its built-in look (label "Зберегти", navy background, white text, 16px). The demo order has no instruction, so everything the run claims is verified by the checker.

The run ends as `passed-awaiting-human`, not accepted: a human decides separately (`npm run factory -- decide <run-id> accept|decline`). The demo never accepts it.

The demo also checks itself. It exits `1` and lists the problems if the defect was rejected for another reason, if a check ended as an environment error, or if the two attempts did not record the **same checker manifest hash**.

## Run it from a clean clone

Requires Node.js 22.12 or newer and git. The corrected version is the checked-out commit, and the defective version is the branch `demo/defect`, so both must be in the clone.

```
git clone <repository-url> ui-factory
cd ui-factory
git fetch origin demo/defect:demo/defect     # makes the branch available locally
npm install
npx playwright install chromium              # once, for the real checker
npm run demo -- --overwrite                  # the clone already has a record in evidence/
```

The working tree must be clean (the controller refuses to start otherwise; changes under `evidence/` do not count). The demo takes the corrected version from `HEAD`.

A demo that behaved as specified replaces the whole `evidence/` directory with the record of its run. Because a record is committed there, the demo refuses to start without `--overwrite` (exit code `2`, no run is created):

```
evidence/ already holds a demo record. Pass --overwrite to replace it (npm run demo -- --overwrite).
```

If `evidence/` does not exist, plain `npm run demo` is enough.

Expected output (SHAs, the run id and the hash differ on your machine):

```
attempt 1: failed (checker exit 1) sha=65b6835661f3
attempt 2: passed (checker exit 0) sha=5d769130872f
run status: passed-awaiting-human
checker manifest hash (same for both attempts): c03dba08…
run directory: /…/ui-factory/runs/run-…
evidence: /…/ui-factory/evidence
Demo OK: the defect was rejected for focus-reachable and the corrected version passed the same checker. Not accepted: a human decides.
```

Exit code: `0` the demo behaved as specified, `1` it did not (the problems are printed), `2` it could not run (existing `evidence/` without `--overwrite`, dirty tree, missing branch, no browser).

Options: `--overwrite` (replace an existing `evidence/`), `--repo <dir>` (default `.`), `--defect-ref <ref>` (default `demo/defect`), `--runs <dir>` (default `runs`), `--budget <usd>` (accepted and ignored: the demo uses the stub, which calls no model, so the recorded budget is `0`).

Each run adds a new directory under the git-ignored `runs/`. The only change a demo makes to tracked files is in `evidence/`, so it can be run again with `--overwrite` without any cleanup. A demo that lists problems or stops with an error leaves `evidence/` as it was.

To get the committed record back after a recording:

```
git restore evidence && git clean -fd evidence
```

## How to read the record

The demo writes everything into `runs/<run-id>/` and, on success, copies it into `evidence/` without the preview builds; in the copy, local paths are replaced by `<repo>`, `<tmp>` and `<home>`. Both paths are printed, and both have the same layout. `demo.md` is the entry point: it repeats the seeded-defect statement and, for both attempts, lists:

| Item | Meaning |
| --- | --- |
| Source | Where the files come from: `demo/defect` or `HEAD`, with the SHA. |
| Verified commit | The commit the controller made and the checker verified; the report's SHA must equal it. |
| Checker command, exit code, verdict | The exact command and the outcome of the independent checker. |
| Failed checks, checks not run | Check ids from the report. |
| Checker manifest hash | The hash of the checker snapshot that judged the attempt. |

```
evidence/  (or runs/<run-id>/)
  demo.md                    the demo summary, from SHA to verdict
  run.json, events.jsonl     the controller record of the whole run
  card.json, approval.json   the approved requirement card
  attempts/1/                the defective version
  attempts/2/                the corrected version
    sha.txt                  verified commit SHA
    isolation-record.json    checker hash before/after the attempt, policy, result
    report/report.md|json    the checker report for exactly that SHA
    checker.log, diff.patch  the checker output and the diff against the previous version
    full.patch             the changed files with every line, marked against the previous version
  component/                 the component folder of the passed version
```

The committed `evidence/` was recorded before `full.patch` existed and has none.

To see a record in the browser, start `npm run factory -- serve` and open <http://127.0.0.1:4177/#demo>: the [Demo record page](panel.md#demo-record) shows both attempts side by side, with their diffs and evidence, read-only. Its data comes from `GET /demo` and the routes under it, for example `curl http://127.0.0.1:4177/demo/results`.

The committed record is [`evidence/`](../evidence/demo.md) (SHAs, verdicts and hashes are as recorded; it has no preview builds). The commands quoted in it name `runs/<run-id>/`, where the run really happened. A run of your own gets another run id and other commit SHAs; compare the verdicts, the failed checks and the manifest hash, and the `demo/defect` source SHA.

Before committing a new record, review its diff for private data, and update the run id, SHAs and checker manifest hash quoted in `factory-assessment.md`, `docs/pull-request.md` and `docs/project-card.md`.

The same manifest hash on both attempts shows that the same unchanged checker judged both versions. The automated checks do not prove full accessibility; they check the listed behaviours only (see [checker.md](checker.md)).

## Real-executor variant

The stub makes the demo repeatable. With the real executor the factory would build the button itself and may or may not produce the defect, so it cannot replace the seeded scenario. To see the real pipeline on the corrected version, run the factory normally with `--executor claude` (see [factory.md](factory.md)); it needs a logged-in Claude Code CLI and spends the given budget.

## The defective branch

`demo/defect` differs from the corrected version in `src/button/Button.tsx` only: a `div` that forwards its props, calls `onClick` unless `disabled`, and has no `button` role and no `tabIndex`. It must never be merged. If `src/button/Button.tsx` changes on the main branch, rebase `demo/defect` so the two stay comparable.
