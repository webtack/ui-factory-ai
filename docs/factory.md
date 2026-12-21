# Factory controller

The controller (`factory/`) runs the pipeline: an approved requirement card goes to an executor agent, the independent checker verifies the result, and a human decides. The agent saying "done" never means "accepted": a run that passes all checks ends as `passed-awaiting-human`, and acceptance is recorded only on an explicit human action. The controller never merges, publishes or releases.

## Configuration

Configuration is validated by `loadConfig` (`factory/config.ts`). Only `budgetUsd` is required; a run without a budget is refused.

| Key | Default | Meaning |
| --- | --- | --- |
| `budgetUsd` | none (required) | Spending limit of one run, in US dollars. |
| `maxFixAttempts` | `2` | Fix attempts after the first failed check: the initial attempt plus two fixes, then the run is handed to a human. |
| `executor` | `stub` | `stub` (deterministic, no model call) or `claude` (`claude -p`). |
| `repoRoot` | `.` | Checkout the runs are created from. It must have no uncommitted changes. |
| `runsDir` | `runs` | Evidence directory (git-ignored). |
| `host` / `port` | `127.0.0.1` / `4177` | API bind address. Only loopback addresses are accepted. |
| `previewPort` | `4178` | Port of the read-only preview server used by the panel (`--preview-port`). |
| `claudeBin` | `claude` | Claude Code executable. |
| `executorEnvAllow` | `[]` | Extra environment variable names passed to the executor, such as the model credential. |

A run is bounded only by the attempt limit and the budget. There is no wall-clock limit; a human can stop a run at any time.

## Statuses

`draft` -> `awaiting-approval` -> `approved` -> `executing` -> `checking`, then one of:

| Status | Meaning |
| --- | --- |
| `rejected` | A check failed; a fix attempt follows while attempts remain. |
| `passed-awaiting-human` | All executed checks passed. Not accepted yet. |
| `accepted` / `declined` | The human decision. |
| `handed-to-human` | The attempt limit was reached. |
| `environment-error` | The checker could not run (exit code 2). Not a defect and not counted as a fix attempt. |
| `isolation-violation` | The checker snapshot or the approved digest did not verify. |
| `stopped` | A human stopped the run. |

Editing the card after approval returns the run to `awaiting-approval`; a human approves a specific card version (its hash).

## Run flow

1. **Create.** The run is created from a component and its params (see [Cards and components](#cards-and-components)); the card is exactly those two things, built without any language model. An unsupported component or invalid params create no run.
2. **Approve.** A human approves one card version by its hash. Editing the card afterwards voids the approval.
3. **Start.** The controller refuses to start unless the working tree is clean, no other run is active and the checker snapshot matches the run's **checker digest** (computed at creation or supplied; see [isolation.md](isolation.md)). It records the base commit SHA and works in a detached worktree without `checker/`.
4. **Attempts.** Each attempt runs the executor in the worktree, then the **controller** commits the result to the branch `factory/<run-id>` (so the SHA comes from trusted code) and runs the pinned checker snapshot on that commit. Checker exit codes: `0` -> `passed-awaiting-human`; `1` -> `rejected`; `2` -> `environment-error` (no attempt is consumed and no defect is claimed).
5. **Limits.** The initial attempt plus at most `maxFixAttempts` (default 2) fixes; the last rejection ends as `handed-to-human`. The budget is split evenly over the maximum number of attempts and passed to the executor as its own per-attempt budget.
6. **Feedback.** A fix attempt receives only the failing check ids and reasons, never checker files.
7. **Verification of the report.** The SHA inside `report.json` must equal the attempt's commit SHA; otherwise the attempt is marked `invalid` and cannot pass.
8. **Stop.** Stopping ends the running process groups; no later stage starts. Process-group termination works on macOS and Linux only.
9. **Decide.** Only an explicit human action records `accepted` or `declined`.

## Executors

- `stub` (default): deterministic, calls no model. It applies the card params: the controller resolves them (palette ids become CSS colours, the size id stays) and the stub rewrites the `DEFAULT_PARAMS` literal of `demo/params.ts` in the workspace, the file a real executor edits. For a card without `params`, or with params equal to the defaults, the file stays byte-identical, so the base commit is verified as it is. If `demo/params.ts` or the declaration is missing, the run ends as `environment-error`. The checker still builds and verifies the result independently. Used for tests and demos.
- `claude`: `claude -p` with `--settings` (the generated isolation policy), `--setting-sources project`, `--max-budget-usd` and `--no-session-persistence`, started with a scrubbed environment (see [isolation.md](isolation.md)). The executor must not commit; the controller does.

If the executor cannot be started (for example `claude` is not installed), the run ends as `environment-error` and no attempt is counted. If it starts but exits non-zero, the exit code is only logged: the workspace is still committed and the checker decides.

The command contract passes `FACTORY_WORKSPACE`, `FACTORY_TASK_FILE` and `FACTORY_PREVIOUS_REPORT` in the environment.

## Evidence layout

```
runs/<run-id>/
  run.json            record: card hash, limits, status history, attempts, base SHA, branch
  card.json           the card with its version hash
  approval.json       the approved card hash and time
  decision.json       the human decision (only after one)
  events.jsonl        every transition and notable event, with timestamps
  attempts/<n>/
    sha.txt           commit SHA of the verified code
    diff.patch        diff against the previous version
    task.md, feedback.md, executor.log, checker.log, settings.json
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

A run needs a clean working tree and a pinned checker, so commit your work first:

```
git status --short                                   # must print nothing
```

When you create a run without a checker digest, the controller exports the checker snapshot of `HEAD` itself and uses its root hash as the run's digest (source `auto`). This records which checker version was used; it does not show that a human reviewed it. To pin a checker you reviewed, create the snapshot yourself and pass its root hash explicitly (source `supplied`):

```
npm run isolation:verify -- snapshot --sha HEAD      # prints "root hash: <digest>"
```

Changing `checker/`, `package.json` or the lockfile changes the digest. A supplied digest then needs a new approval; an automatic one is recomputed for the new `HEAD`.

## Cards and components

A requirement card is a **component** and its **params**; nothing else. It has no title, free-text requirements or notes: what is verified is the list of checks in the checker, and the card, the panel and the executor task all show that list (id and title of every check) instead of restating it in prose. A card sent with any other field (for example `requirements`) is rejected, and the message names the field. `component` is a registry key, not free text: the id of a component folder in `checker/components/` (today only `button`, labelled "Button"; see [checker.md](checker.md)). A card that omits it gets `button`, and the legacy value `Save button` of older cards is read as `button`.

The controller refuses a card for a component the checker does not support, whether the card was created from the API, from the CLI, from the panel or edited: the message names the value and the supported ids (`Unsupported component "modal". Supported components: button.`) and no run is created. At creation and in `GET /components` the list is read from the checker committed at `HEAD` (no clean tree needed); when a run starts, the card is checked again against the pinned checker snapshot and the start is refused, with the reason recorded, if it is not supported there. The approved card's component is passed to the checker as `--component`, so the checker never reads card text. Adding a component is a change of the checker (a new folder), not of the card.

Runs stored before this change may have a card with `title`, `requirements` and `notes`. They are read without error as a component and params; the removed fields are ignored, and the card hash and approval recorded at the time are kept as they are (nothing is recomputed or migrated).

### Parameters

`params` holds the values chosen for the parameters the component declares in the checker (`component.json`; see [checker.md](checker.md#parameters)). For `button`: `text` (1 to 40 characters), `background` and `color` (ids from the palette `white`, `navy`, `red`, `yellow`) and `size` (`small`, `normal`, `xl`). Every parameter has a default (text `Зберегти`, `navy` on `white`, `normal`); a card without `params`, or without some parameter, gets the defaults, and the defaults are not stored in the card, so existing cards and their hashes do not change. The params are part of the card version hash: changing a colour after approval voids the approval like any other edit.

```json
{
  "component": "button",
  "params": { "text": "Pay", "background": "red", "color": "white", "size": "xl" }
}
```

The controller validates `params` against the declaration wherever it validates the component (creation, edit, and again at start against the pinned snapshot). A bad value is refused with a message that names the parameter and the allowed values, for example `Invalid params: background: "hotpink" is not allowed; use one of: white, navy, red, yellow`, and no run is created. The task text given to the executor names the component, states the effective params (given values plus defaults) by name and concrete value, for example `Background colour: red (#b00020)` and `Size: xl (font size 24px)`, and lists the id and title of every check of the pinned checker under "Checks that will verify the result". The checker's code stays hidden; only what is verified is named. The approved params are passed to the checker as `--params '<json>'` next to `--component`; a card without params passes none and the checker applies the defaults itself. The run's `run-started` event records the params. A readable colour pair is not enforced by the controller: an unreadable pair is accepted into the run and fails `param-contrast` in the checker.

## Running a stub run (no model call)

The stub executor applies the card params to `demo/params.ts` (a run with default params leaves the workspace unchanged), then the real checker verifies the result. Create a run for the default button:

```
npm run factory -- run --budget 5 --yes
```

A run with non-default params passes the `param-*` checks on the first attempt, because the stub writes them into the demo page:

```
npm run factory -- run \
  --component button \
  --params '{"text":"Pay","background":"red","color":"yellow","size":"small"}' \
  --budget 5 \
  --yes
```

The attempt commit then changes `demo/params.ts` (visible in the run's `diff.patch`).

The digest is computed from `HEAD`. To use a digest you approved, add `--checker-digest <digest>`. `--component <id>` (default `button`) names the component and `--params <json>` the values of its parameters (a JSON object; omitted parameters take the defaults). The CLI has no free-text option: `--order` and `--card` do not exist.

`--yes` approves the shown card version (without it the CLI asks). It never accepts the result: a passing run ends as `passed-awaiting-human`, and you decide separately:

```
npm run factory -- status <run-id>
npm run factory -- decide <run-id> accept      # or decline
```

Exit code of `run`: `0` checks passed and a human decision is awaited, `1` any other final status (rejected and handed over, environment error, isolation violation, stopped), `2` refused (dirty tree, digest mismatch, no budget, usage error).

## Running a real run

```
npm run factory -- run --executor claude --component button --budget 5
```

The `claude` executor needs a logged-in Claude Code CLI; pass extra environment variable names it needs through the `executorEnvAllow` configuration. All the limits above apply: at most the initial attempt plus two fixes, the budget split over the attempts, and no time limit.

## Local API

`npm run factory -- serve --budget 5` starts the API and the [panel](panel.md) on `127.0.0.1:4177` (and the preview server on `4178`) (loopback only; requests with a non-loopback `Host` or `Origin` are refused).

| Endpoint | Purpose |
| --- | --- |
| `GET /components` | The supported components, `{components: [{id, label, source, declaration, checks}]}`, read from the checker at `HEAD`; works on a dirty tree. `source` is the repository path of the component's source file (for `button`, `src/button/Button.tsx`), declared in the checker's `component.json`; the panel shows it on the result screen. `checks` lists every check the checker reports for the component as `{id, title}`, `build` first, then the component's own checks, then the shared ones; the titles state what is verified. `declaration` holds `params` (each with its `default`), `palettes.colors` (`id`, `label`, `value`) and `sizes` (`id`, `label`, `fontSize`); it is empty (`params: {}`) for a component without parameters. |
| `POST /runs` `{component?, params?, checkerDigest?}` | Create a run whose card is that component with those params; no language model is involved. `component` defaults to `button`; `params` must match the declaration; an unsupported component, invalid params or any other field (such as `order`, `card` or `requirements`) are rejected with `400` and no run is created. Without `checkerDigest` the controller computes it from the snapshot of `HEAD` (clean tree required); the run reports `checkerDigest` and `checkerDigestSource` (`auto` or `supplied`). |
| `GET /runs`, `GET /runs/:id`, `GET /runs/:id/card` | List (`{id, status, component, attempts, cardHash}` per run), read, read the card and its approval. |
| `PUT /runs/:id/card` `{card}` | Edit the card; voids an approval. |
| `POST /runs/:id/submit`, `POST /runs/:id/approve` `{cardHash}` | Submit for approval; approve one card version. |
| `POST /runs/:id/start` | Start in the background (`409` with the reason when refused). |
| `POST /runs/:id/stop` | Stop and end running processes. |
| `POST /runs/:id/decision` `{decision: "accept"\|"decline"}` | The human decision. |
| `GET /runs/:id/results` | Status, attempts and the checker reports. |
| `GET /runs/:id/events?after=N` | Replay of the event log. |
| `GET /runs/:id/events/stream` | The same as Server-Sent Events; ends when the run settles. |
| `GET /runs/:id/attempts/:n/diff`, `.../evidence/:file` | Read-only text evidence of an attempt (see [panel.md](panel.md)). |
| `GET /` | The built web panel (see [panel.md](panel.md)). |

```
curl -s -X POST localhost:4177/runs -H 'content-type: application/json' \
  -d '{"component":"button","params":{"text":"Pay","size":"xl"}}'
# 201 {"id":"run-…","status":"draft","card":{"component":"button","params":{"text":"Pay","size":"xl"}},"cardHash":"…",…}

curl -s localhost:4177/components
# {"components":[{"id":"button","label":"Button","source":"src/button/Button.tsx","declaration":{"params":{...},"palettes":{...},"sizes":[...]},
#   "checks":[{"id":"build","title":"The project builds with npm run build"},
#             {"id":"focus-reachable","title":"Button can be reached with Tab"}, ...,
#             {"id":"a11y-scan","title":"axe-core finds no serious or critical violations"}]}]}
```

## Limits of what is proven

A passing run means the independent checks passed on one exact commit, not that the component is fully accessible or correct: automated accessibility checks cover only a subset of problems, a check that was not run is reported as `not-run`, and the checker isolation is detection, not a sandbox (see [isolation.md](isolation.md) and [checker.md](checker.md)). A human decides. One run at a time; Windows is not supported.
