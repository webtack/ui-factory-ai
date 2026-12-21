# Seeded defect demo

The demo shows the point of the project: the factory **rejects a good-looking but broken button and accepts a correct one, with the identical checker**. A button that looks right and reacts to the mouse is not yet a correct one.

> **Honesty note.** The defect is *seeded*: it was written by hand, as the task card allows, and a scripted stub executor injects it. It is not a mistake of a real agent. What is real: the checker, its read-only snapshot, the controller, the browser and the reports.

## What the demo does

One factory run with two attempts, both checked by the same checker snapshot:

| Attempt | Version | Expected result |
| --- | --- | --- |
| 1 | The branch `demo/defect`: the button is a `div` with a click handler. The mouse click increases the counter, but `Tab` never focuses it and `Enter`/`Space` do nothing. | The checker exits `1`; `focus-reachable` is `failed` (together with `focus-visible`, `activate-enter` and `activate-space`, which need focus first). Run status `rejected`. |
| 2 | The corrected version, `HEAD`: the native `<button>` of `src/button/`. | The checker exits `0`; every check in the report is `passed` (the report has no `visual-reference` check: screenshots are not compared). Run status `passed-awaiting-human`. |

Both versions are the button with its default parameters (text "Зберегти", navy background, white text, size `normal`), which the checker verifies on every run, so the parameter checks pass for the corrected version. The recorded runs under `evidence/` were made before the parameter checks existed and keep their original check lists.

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
npm run demo
```

The working tree must be clean (the controller refuses to start otherwise). `npm run demo` takes the corrected version from `HEAD`.

Expected output (SHAs, the run id and the hash differ on your machine):

```
attempt 1: failed (checker exit 1) sha=65b6835661f3
attempt 2: passed (checker exit 0) sha=5d769130872f
run status: passed-awaiting-human
checker manifest hash (same for both attempts): c03dba08…
evidence: /…/ui-factory/evidence/INDEX.md
Demo OK: the defect was rejected for focus-reachable and the corrected version passed the same checker. Not accepted: a human decides.
```

Exit code: `0` the demo behaved as specified, `1` it did not (the problems are printed), `2` it could not run (dirty tree, missing branch, no browser).

Options: `--repo <dir>` (default `.`), `--defect-ref <ref>` (default `demo/defect`), `--evidence <dir>` (default `evidence`), `--runs <dir>` (default `runs`), `--budget <usd>` (default `5`; the stub calls no model, so nothing is spent).

Each run overwrites the `evidence/` directory with the new run, which leaves the working tree changed. To run the demo again, first discard or commit that change (`git restore evidence && git clean -fd evidence`). The full run record also stays in the git-ignored `runs/`.

## How to read the evidence

`evidence/INDEX.md` is the entry point. It maps each SHA to its verdict and repeats the seeded-defect statement. For both attempts it lists:

| Item | Meaning |
| --- | --- |
| Source | Where the files come from: `demo/defect` or `HEAD`, with the SHA. |
| Verified commit | The commit the controller made and the checker verified; the report's SHA must equal it. |
| Checker exit, verdict, failed checks | The outcome of the independent checker. |

```
evidence/
  INDEX.md, index.json       the SHA-to-verdict index
  run.json, events.jsonl     the controller record of the whole run
  card.json, approval.json   the approved requirement card
  defective/                 attempt 1
  corrected/                 attempt 2
    sha.txt                  verified commit SHA
    command.txt              the exact checker command
    manifest-hash.txt        checker snapshot manifest hash
    isolation-record.json    checker hash before/after the attempt, policy, result
    report/report.md|json    the checker report for exactly that SHA
    checker.log, diff.patch  the checker output and the diff against the previous version
```

The committed `evidence/` has local paths replaced by `<repo>` and `<tmp>`; a fresh `npm run demo` writes the real paths of your machine.

Identical `manifest-hash.txt` files in `defective/` and `corrected/` show that the same unchanged checker judged both versions. The automated checks do not prove full accessibility; they check the listed behaviours only (see [checker.md](checker.md)).

## Real-executor variant

The stub makes the demo repeatable. With the real executor the factory would build the button itself and may or may not produce the defect, so it cannot replace the seeded scenario. To see the real pipeline on the corrected version, run the factory normally with `--executor claude` (see [factory.md](factory.md)); it needs a logged-in Claude Code CLI and spends the given budget.

## The defective branch

`demo/defect` differs from the corrected version in `src/button/Button.tsx` only: a `div` that forwards its props, calls `onClick` unless `disabled`, and has no `button` role and no `tabIndex`. It must never be merged. If `src/button/Button.tsx` changes on the main branch, rebase `demo/defect` so the two stay comparable.
