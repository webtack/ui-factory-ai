# Factory controller

The controller (`factory/`) runs the pipeline: an approved requirement card goes to an executor agent, the independent checker verifies the result, and a human decides. The agent saying "done" never means "accepted": a run that passes all checks ends as `passed-awaiting-human`, and acceptance is recorded only on an explicit human action. The controller never merges, publishes or releases.

## Configuration

Configuration is validated by `loadConfig` (`factory/config.ts`). Nothing is required with the default `stub` executor. The `claude` executor requires `budgetUsd`; without a budget it is refused.

| Key | Default | Meaning |
| --- | --- | --- |
| `budgetUsd` | none; required with `claude` | Spending limit of one run, in US dollars (`--budget` or `FACTORY_BUDGET_USD`). With `stub`, which spends nothing, any value is ignored and the run records `0`. |
| `maxFixAttempts` | `2` | Fix attempts after the first failed check: the initial attempt plus two fixes, then the run is handed to a human. |
| `timeLimitSeconds` | `600` | Wall-clock limit of one run in seconds, all attempts together (`--time-limit`). Greater than `0`, at most `2147483`. See [Run flow](#run-flow), step 5. |
| `executor` | `stub` | `stub` (deterministic, no model call) or `claude` (`claude -p`). |
| `repoRoot` | `.` | Checkout the runs are created from. It must have no uncommitted changes outside `evidence/` (the committed demo record, see [README.md](README.md#seeded-defect-demo)). |
| `runsDir` | `runs` | Evidence directory (git-ignored). |
| `host` / `port` | `127.0.0.1` / `4177` | API bind address. Only loopback addresses are accepted. |
| `previewPort` | `4178` | Port of the read-only preview server used by the panel (`--preview-port`). |
| `seedDefect` | `false` | [Seeded defect mode](#seeded-defect-mode) (`--seed-defect`, for `run` and `serve`); `stub` only. |
| `claudeBin` | `claude` | Claude Code executable. |
| `executorEnvAllow` | `[]` | Extra environment variable names passed to the executor. It is set in code that calls `loadConfig`; the CLI has no option for it. The `claude` executor's login token is passed without it (see [Login](#login)). |

A run is bounded by the attempt limit, the time limit (10 minutes by default) and, with `claude`, the budget. A human can stop a run at any time.

```
npm run factory -- run --yes --time-limit 120    # hand over to a human after 2 minutes
```

## Statuses

`draft` -> `awaiting-approval` -> `approved` -> `executing` -> `checking`, then one of:

| Status | Meaning |
| --- | --- |
| `rejected` | A check failed; a fix attempt follows while attempts remain. |
| `passed-awaiting-human` | All executed checks passed. Not accepted yet. |
| `accepted` / `declined` | The human decision. |
| `handed-to-human` | The attempt limit was reached, the time limit expired, or the card has an instruction and the executor changed nothing in the component. The run's `note` tells the last two cases. |
| `environment-error` | The checker could not run (exit code 2). Not a defect and not counted as a fix attempt. |
| `isolation-violation` | The checker snapshot or the approved digest did not verify. |
| `stopped` | A human stopped the run. |

Editing the card after approval returns the run to `awaiting-approval`; a human approves a specific card version (its hash).

## Run flow

1. **Create.** The run is created from a component and an optional instruction (see [Cards and components](#cards-and-components)); the card is exactly those, built without any language model. An unsupported component or an instruction over 2000 characters creates no run.
2. **Approve.** A human approves one card version by its hash. Editing the card afterwards voids the approval.
3. **Start.** The controller refuses to start unless the card still matches its approved hash, the executor can follow the card's instruction (if it has one), the working tree is clean (changes under `evidence/`, the demo record, do not count), no other run is active and the checker snapshot matches the run's **checker digest** (computed at creation or supplied; see [isolation.md](isolation.md)). It records the base commit SHA and builds a temporary workspace from it (see [Workspace](#workspace)).
4. **Attempts.** Each attempt runs the executor in the workspace, then the **controller** restores everything outside the component folder, commits the result in the run's own temporary repository (so the SHA comes from trusted code) and runs the pinned checker snapshot on that commit. Checker exit codes: `0` -> `passed-awaiting-human`; `1` -> `rejected`; `2` -> `environment-error` (no attempt is consumed and no defect is claimed).
5. **Limits.** The initial attempt plus at most `maxFixAttempts` (default 2) fixes; the last rejection ends as `handed-to-human`. A `claude` run budget is split evenly over the maximum number of attempts and passed to the executor as its own per-attempt budget.
   The **time limit** (`timeLimitSeconds`) counts from the start of execution, covers all attempts and is recorded in the run's `limits` (the value applied at start); waiting for approval or for the decision does not count. When it expires, the controller logs `time-limit-reached`, ends the running process groups as a stop does, starts no later stage or attempt, and ends the run as `handed-to-human` with the note `The time limit of 600 seconds expired before the run finished.` The interrupted attempt has the verdict `stopped`. A human stop that came first keeps `stopped`, and an isolation violation is still reported first. The configuration of the running controller applies, not the value stored when the run was created.
6. **Feedback.** A fix attempt receives only the failing check ids and reasons, never checker files.
   **Nothing changed.** When the card has an instruction and nothing in the component folder differs from the base commit except its `README.md`, there is nothing to check: the checker does not run, no further attempt starts and the run ends as `handed-to-human` with the note `The executor changed nothing in the component (exit code 1), so the instruction was not carried out and no check was run.` The attempt keeps its log and diff, has no report and no verdict (the CLI prints `not checked`). An isolation violation is still reported first. A card without an instruction is checked as it is.
7. **Verification of the report.** The SHA inside `report.json` must equal the attempt's commit SHA; otherwise the attempt is marked `invalid` and cannot pass.
8. **Stop.** Stopping ends the running process groups; no later stage starts. Process-group termination works on macOS and Linux only.
9. **Result.** When the checks pass, every file of the component folder, as committed in the verified attempt, is stored in `runs/<run-id>/component/` (see [Result](#result)).
10. **Decide.** Only an explicit human action records `accepted` or `declined`. Accepting records the decision only; nothing is copied into the project.

## Workspace

A run leaves your repository as it was: it creates no branch, commit, ref or worktree. The controller exports these paths of the base commit into a temporary folder:

- the component folder (for `button`, `src/button/`);
- `demo/`, the test stand the checker clicks;
- `package.json`, `tsconfig.json`, `vite.config.ts`.

Factory code, the panel, specs, documentation and evidence are not there, and `node_modules` is a link to the project's one. Attempts are committed in a throwaway git repository that lies beside the workspace, not inside it, and both are deleted after the run. An attempt's SHA therefore identifies the code in the evidence but cannot be checked out later; each attempt keeps its `diff.patch` and `full.patch`.

Only the component folder is kept from the executor. A change to the stand or the build configuration is discarded before the check, so an instruction that needs another page (two buttons, a new layout around them) cannot be carried out. The task text says both things and asks for `README.md` in the component folder, describing the component, its usage with an example and its states. The README is not checked: a run without one can pass, and the README alone does not count as carrying out an instruction.

## Result

A run whose checks passed has the component in one folder:

```
runs/<run-id>/component/
  Button.tsx        the component
  button.css        its styles
  Button.test.tsx   the executor's own unit tests
  README.md         description written by the executor (when it wrote one)
```

To use it, copy the folder into a React project and import the component:

```
mkdir -p ../my-app/src/button
cp -R runs/<run-id>/component/. ../my-app/src/button/
```

```tsx
import { Button } from './button/Button';

export const Example = () => <Button onClick={() => console.log('saved')} />;
```

The files are the ones the checks ran on. A run that did not pass has no `component/`.

## Executors

- `stub` (default): deterministic, calls no model, so it **cannot follow an instruction**, and a card with one is refused at creation, at edit and at start (`The "stub" executor cannot follow an instruction. Start the factory with --executor claude, or remove the instruction.`). Without an instruction it leaves the workspace unchanged and the checker verifies the base commit. Used for tests and demos.
- `claude`: `claude -p` with `--settings` (the generated isolation policy), `--setting-sources project`, `--tools Read,Edit,Write,Glob,Grep`, `--strict-mcp-config`, `--permission-mode acceptEdits`, `--permission-prompts none`, `--max-budget-usd`, `--no-session-persistence`, `--output-format stream-json` and `--verbose` (which the CLI requires for that format), started with a scrubbed environment (see [isolation.md](isolation.md)). It can read, search and edit files only: it has no shell and no MCP server, so it cannot run tests or a build; the checker does. The executor must not commit; the controller does. With the scrub variable set (see [isolation.md](isolation.md)) Claude Code 2.1.355 forces the permission mode back to `default` and says so in `executor.log`; edits inside the workspace are still allowed by the rules of the generated settings.

If the executor cannot be started (for example `claude` is not installed), the run ends as `environment-error` and no attempt is counted. If it starts but exits non-zero, the exit code is logged and the checker decides, unless the card has an instruction and nothing was changed (see [Run flow](#run-flow)).

### Check progress

While the checker runs, the controller reads its [progress lines](checker.md#progress-lines) and adds an event when a check starts and when it has a result:

```json
{"seq":9,"at":"2026-12-22T09:08:02.000Z","type":"check-started","data":{"attempt":1,"check":"build"}}
{"seq":10,"at":"2026-12-22T09:08:04.000Z","type":"check-result","data":{"attempt":1,"check":"build","status":"passed","reason":null}}
```

After the checker ends, the controller adds a `check-result` again for every check whose status or reason in `report.json` differs from what was streamed, so the latest result of each check matches the report. A stopped run logs no result for the check it interrupted. Every stdout line of the checker stays in `checker.log`.

### Activity and usage

While `claude` works, the factory reads its streamed output and adds one `executor-activity` event to `events.jsonl` for each file it reads, searches or edits:

```json
{"seq":6,"at":"2026-12-22T09:07:50.000Z","type":"executor-activity","data":{"attempt":1,"action":"edit","path":"src/button/button.css"}}
```

`action` is `read`, `search` or `edit`. `path` is relative to the workspace (`.` is the workspace itself) and is `null` when the call names no path (a search of everything) or one outside the workspace. The event never holds the agent's messages or file contents. Output the factory does not understand is skipped.

For every edit or write inside the workspace the controller also records what was asked to change, in `attempts/<n>/edits.jsonl`, and the event names the record with `"edit": <number>`:

```json
{"edit":1,"path":"src/button/button.css","old":"  background: #1d4ed8;","new":"  background: #b91c1c;","cut":false,"remark":"The card asks for a red button, so I change the background.","remarkCut":false}
```

`old` is `null` when a whole file is written. At most 200 KB of content is kept per step; `cut` is `true` when something was left out. This is the request, not the result: an edit can be refused or later discarded, and the attempt's `diff.patch` shows what was kept. Reads, searches and paths outside the workspace record no content.

`remark` is the executor's last message before that call in the same attempt: the latest non-blank `text` or `thinking` block of the stream. It stays current until the executor writes another one, so edits made in one go share it, and it may speak about an earlier step than this edit. At most 4 KB of it is kept, apart from the 200 KB of content; `remarkCut` is `true` when something was left out. Both fields are absent when the executor wrote nothing before the edit, and in runs recorded before the remark was kept.

When the executor returns, the attempt in `run.json` gets `usage`:

```json
{"status":"reported","costUsd":0.0219,"tokens":{"input":8,"output":375,"cacheRead":25839,"cacheWrite":3895}}
```

The other values are `{"status":"unknown"}` (the executor was stopped, could not start or ended without reporting a cost) and `{"status":"no-model"}` (the stub). An unknown cost is never written as zero, and runs recorded before this have no `usage`, which means unknown too. `costUsd` is the estimate of Claude Code at list prices, not a bill; with a subscription token nothing is charged per run.

The command contract passes `FACTORY_WORKSPACE`, `FACTORY_TASK_FILE` and `FACTORY_PREVIOUS_REPORT` in the environment.

## Evidence layout

```
runs/<run-id>/
  run.json            record: card hash, limits, status history, attempts, base SHA
  card.json           the card with its version hash
  approval.json       the approved card hash and time
  decision.json       the human decision (only after one)
  events.jsonl        every transition and notable event, with timestamps
  component/          the component of a passed run (see Result)
  attempts/<n>/
    sha.txt           commit SHA of the verified code
    diff.patch        diff against the previous version
    full.patch        the same change with every line of each changed text file (a binary file is only named)
    task.md, feedback.md, checker.log, settings.json
    edits.jsonl       the change each edit or write step of `claude` asked for (holds file contents)
    executor.log      what the executor wrote to stderr and its final answer
    executor.stream.jsonl   the raw output of `claude` (holds file contents; the API does not serve it)
    isolation-record.json   checker manifest hash before/after, policy, result
    report/report.json, report/report.md   the checker's report for exactly that SHA
    preview/          the demo build of that attempt (when the build succeeded), served to the panel
```

The checker snapshot manifest hash is recorded for every attempt in `run.json`; identical hashes across attempts show that the same checker version was used.

## Setup

Requires Node.js 22.12 or newer and the root dependencies (`zod` is one of them):

```
npm install
npx playwright install chromium   # once, for the real checker
```

A run needs a clean working tree (changes under `evidence/` do not count) and a pinned checker, so commit your work first:

```
git status --short                                   # must print nothing
```

When you create a run without a checker digest, the controller exports the checker snapshot of `HEAD` itself and uses its root hash as the run's digest (source `auto`). This records which checker version was used; it does not show that a human reviewed it. To pin a checker you reviewed, create the snapshot yourself and pass its root hash explicitly (source `supplied`):

```
npm run isolation:verify -- snapshot --sha HEAD      # prints "root hash: <digest>"
```

Changing `checker/`, `package.json` or the lockfile changes the digest. A supplied digest then needs a new approval; an automatic one is recomputed for the new `HEAD`.

## Cards and components

A requirement card is a **component** and an optional **instruction**; nothing else. It has no title, list of requirements or notes: what is verified automatically is the list of checks in the checker, which the panel's card screen and the executor task show (id and title of every check). A card sent with any other field (for example `requirements` or `params`) is rejected, and the message names the field. `component` is a registry key, not free text: the id of a component folder in `checker/components/` (today only `button`, labelled "Button"; see [checker.md](checker.md)). A card that omits it gets `button`, and the legacy value `Save button` of older cards is read as `button`.

The controller refuses a card for a component the checker does not support, whether the card was created from the API, from the CLI, from the panel or edited: the message names the value and the supported ids (`Unsupported component "modal". Supported components: button.`) and no run is created. At creation and in `GET /components` the list is read from the checker committed at `HEAD` (no clean tree needed); when a run starts, the card is checked again against the pinned checker snapshot and the start is refused, with the reason recorded, if it is not supported there. The approved card's component is passed to the checker as `--component`, so the checker never reads card text. Adding a component is a change of the checker (a new folder), not of the card.

Runs stored earlier may have a card with `title`, `requirements`, `notes` or `params`. They are read without error; the removed fields are ignored, and the card hash and approval recorded at the time are kept as they are (nothing is recomputed or migrated). Such an approved run that has not started is refused at start, because its card no longer matches the approved hash: create and approve a new run.

### Instruction

`instruction` is free text that says what you want, for example `Label the button "Pay" and make it red`. It is trimmed, a blank value means none, and it holds at most 2000 characters. It is part of the card version hash, so changing it after approval voids the approval.

```json
{
  "component": "button",
  "instruction": "Label the button \"Pay\" and make it red"
}
```

The instruction reaches only the executor: the task text (`attempts/<n>/task.md`) names the component, contains the instruction unchanged in its own section, says that the checks apply whatever the instruction says, and lists the id and title of every check of the pinned checker under "Checks that will verify the result". The checker's code stays hidden; only what is verified is named.

**No automated check verifies the instruction.** The checker never receives it, so a run can pass every check without doing what you asked (a change to any file is enough for the checks to run). Read the result and compare it with your instruction before accepting. An instruction that asks for something a check forbids (for example removing the focus indicator) does not change the checks: the run is rejected.

## Running a stub run (no model call)

The stub executor changes nothing, so the real checker verifies the base commit (and the run's `component/` is the component as committed):

```
npm run factory -- run --yes
```

The digest is computed from `HEAD`. To use a digest you approved, add `--checker-digest <digest>`. `--component <id>` (default `button`) names the component and `--instruction <text>` the instruction, which needs `--executor claude`. After a passed run with an instruction the CLI prints that no automated check verified it.

`--yes` approves the shown card version (without it the CLI asks). It never accepts the result: a passing run ends as `passed-awaiting-human`, and you decide separately:

```
npm run factory -- status <run-id>
npm run factory -- decide <run-id> accept      # or decline
```

Exit code of `run`: `0` checks passed and a human decision is awaited, `1` any other final status (rejected and handed over, environment error, isolation violation, stopped), `2` refused (dirty tree, digest mismatch, no budget with `claude`, usage error).

## Seeded defect mode

To show the factory giving up, start it with `--seed-defect`. The stub executor then puts the defective button of the branch `demo/defect` (a `div` with a click handler) into the workspace in **every** attempt and never fixes it. The checker, the limits and the statuses are those of any other run, so with the default limits three attempts are rejected (`focus-reachable` is `failed`) and the run ends as `handed-to-human`.

```
git fetch origin demo/defect:demo/defect     # only needed in a clone that lacks the branch
npm run factory -- run --yes --seed-defect   # exit code 1
npm run factory -- serve --seed-defect       # the same from the panel
```

The output begins with the mode and ends with the failed attempts, for example:

```
Seeded defect mode: every attempt gets the defective component from demo/defect (1a2b3c4d5e6f). It is injected on purpose and is not an agent mistake.
...
attempt 1: failed sha=…
attempt 2: failed sha=…
attempt 3: failed sha=…
status: handed-to-human
```

Attempts 2 and 3 have an empty diff: nothing was fixed. The run's `run.json` records `seededDefect: {"ref": "demo/defect", "sha": "…"}`, `GET /executor` reports it while the server is in this mode, and the [panel](panel.md#seeded-defect) labels such runs, so a seeded failure cannot be taken for a real one.

The factory refuses to start (exit code `2`, no run is created) when:

- the executor is not `stub`: `--seed-defect works with the stub executor only, not --executor claude`;
- the branch is missing: `The defective version "demo/defect" does not exist in …`, with the fetch command;
- the branch changes `checker/`, `package.json` or `package-lock.json`, or changes nothing.

`decide` and `status` ignore the flag. The flag does not touch `evidence/`; the recorded demo is [described here](README.md#seeded-defect-demo).

## Running a real run

```
npm run factory -- run --executor claude --component button \
  --instruction 'Label the button "Pay" and make it red' --budget 5
```

All the limits above apply: at most the initial attempt plus two fixes, the budget split over the attempts, and the time limit for the whole run (raise it with `--time-limit` if a model run needs more than 10 minutes).

### Login

The `claude` executor runs with a scrubbed environment, without `HOME`, so a Claude Code login kept in the Keychain or in your user files is not available to it. It logs in with a token:

```
claude setup-token                       # creates a long-lived token
export CLAUDE_CODE_OAUTH_TOKEN=<token>   # then start the factory from this shell
```

Instead of exporting it you can keep it in the `env` section of your Claude Code settings (`~/.claude/settings.json`, or `settings.json` in `CLAUDE_CONFIG_DIR`):

```json
{ "env": { "CLAUDE_CODE_OAUTH_TOKEN": "<token>" } }
```

The environment wins over the settings, and nothing else is read from that file. Without a token the run still starts; the CLI then reports in `executor.log` that it is not logged in, and a run with an instruction is handed to a human. `apiKeyHelper` is not supported, and an API key can be passed only through `executorEnvAllow` in code. How the token is protected: [isolation.md](isolation.md).

## Local API

`npm run factory -- serve` (add `--executor claude --budget 5` for real runs) builds the panel, then starts the API and the [panel](panel.md) on `127.0.0.1:4177` (and the preview server on `4178`) (loopback only; requests with a non-loopback `Host` or `Origin` are refused).

| Endpoint | Purpose |
| --- | --- |
| `GET /executor` | The configured executor, `{name, followsInstructions}`: `claude` can follow an instruction, `stub` cannot. In [seeded defect mode](#seeded-defect-mode) also `seededDefect: {ref, sha}`. |
| `GET /components` | The supported components, `{components: [{id, label, source, checks}]}`, read from the checker at `HEAD`; works on a dirty tree. `source` is the repository path of the component's source file (for `button`, `src/button/Button.tsx`), declared in the checker's `component.json`; the panel does not show it. `checks` lists every check the checker reports for the component as `{id, title, file}` (`file` is the checker file that performs it), `build` first, then the component's own checks, then the shared ones; the titles state what is verified. |
| `POST /runs` `{component?, instruction?, checkerDigest?}` | Create a run whose card is that component with that instruction; no language model is involved. `component` defaults to `button`; an unsupported component, an instruction over 2000 characters, an instruction the executor cannot follow or any other field (such as `params`, `card` or `requirements`) are rejected with `400` and no run is created. Without `checkerDigest` the controller computes it from the snapshot of `HEAD` (clean tree required); the run reports `checkerDigest` and `checkerDigestSource` (`auto` or `supplied`). |
| `GET /runs`, `GET /runs/:id`, `GET /runs/:id/card` | List every stored run, oldest first (`{id, status, component, instruction, createdAt, attempts, cardHash, active}` per run; `instruction` only when the card has one, `active` is true only while this server executes the run; a record that cannot be read is `{id, unreadable: true}`), read, read the card and its approval. |
| `PUT /runs/:id/card` `{card}` | Edit the card; voids an approval. An instruction the executor cannot follow is rejected with `400`. |
| `POST /runs/:id/submit`, `POST /runs/:id/approve` `{cardHash}` | Submit for approval; approve one card version. |
| `POST /runs/:id/start` | Start in the background (`409` with the reason when refused). |
| `POST /runs/:id/stop` | Stop and end running processes. |
| `POST /runs/:id/decision` `{decision: "accept"\|"decline"}` | The human decision. |
| `GET /runs/:id/results` | Status, attempts, the checker reports and `component`: `{path, files}` of a passed run, otherwise `null`. |
| `GET /runs/:id/events?after=N` | Replay of the event log. |
| `GET /runs/:id/events/stream` | The same as Server-Sent Events; ends when the run settles. |
| `GET /runs/:id/attempts/:n/diff`, `.../evidence/:file` | Read-only text evidence of an attempt (see [panel.md](panel.md)), for example `.../attempts/1/evidence/full.patch`. |
| `GET /runs/:id/attempts/:n/edits/:k` | Requested edit `k` of an attempt: `{edit, path, old, new, cut}`, with `remark` and `remarkCut` when recorded; `404` when there is none. |
| `GET /runs/:id/code/check/:checkId` | The file that performs a check, as committed at the run's base commit: `{path, content}`. The file holds only that check: `checker/components/<component>/checks/<checkId>.mjs`, or `checker/lib/checks/<checkId>.mjs` for `build` and the shared checks. `404` for a run recorded when checks did not have their own files. |
| `GET /runs/:id/code/executor` | The adapter file of the run's executor at the base commit, the same shape. `404` before the executor started. |
| `GET /demo`, `/demo/results`, `/demo/events`, `/demo/summary`, `/demo/attempts/:n/evidence/:file`, `/demo/attempts/:n/edits/:k`, `/demo/code/...` | The same for the [demo record](README.md#seeded-defect-demo) in `evidence/`; `404` when there is none. |

The code endpoints take a check id, never a file path. When the base commit cannot be read (for example in a shallow clone) they answer `404`; no other version is returned.
| `GET /` | The built web panel (see [panel.md](panel.md)). |

```
curl -s -X POST localhost:4177/runs -H 'content-type: application/json' \
  -d '{"component":"button","instruction":"Label the button Pay"}'
# 201 (with --executor claude; the default stub answers 400) {"id":"run-…","status":"draft","card":{"component":"button","instruction":"Label the button Pay"},"cardHash":"…",…}

curl -s localhost:4177/components
# {"components":[{"id":"button","label":"Button","source":"src/button/Button.tsx",
#   "checks":[{"id":"build","title":"The project builds with npm run build","file":"checker/lib/checks/build.mjs"},
#             {"id":"focus-reachable","title":"Button can be reached with Tab","file":"checker/components/button/checks/focus-reachable.mjs"}, ...,
#             {"id":"a11y-scan","title":"axe-core finds no serious or critical violations","file":"checker/lib/checks/a11y-scan.mjs"}]}]}

curl -s localhost:4177/runs/run-…/code/check/focus-reachable
# {"path":"checker/components/button/checks/focus-reachable.mjs","content":"…"}

curl -s localhost:4177/runs/run-…/code/executor
# {"path":"factory/executors/stub.ts","content":"…"}
```

## Limits of what is proven

A passing run means the independent checks passed on one exact commit, not that the component is fully accessible or correct: automated accessibility checks cover only a subset of problems, a check that was not run is reported as `not-run`, and the checker isolation is detection, not a sandbox (see [isolation.md](isolation.md) and [checker.md](checker.md)). A human decides. One run at a time; Windows is not supported.
