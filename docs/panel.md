# Factory panel

The panel is a small web page for the factory controller (see [factory.md](factory.md)). You order a component, watch the run and judge the result instead of reading logs. It is a thin client: every status, limit and decision comes from the controller, and it uses the controller's local API only.

## Start

Requires Node.js 22.12 or newer and `npm install` (the panel is the npm workspace `panel/`).

```
npm run factory -- serve        # builds the panel, then starts the API, panel and preview server
```

This starts the factory with the `stub` executor, which needs no budget. For real runs use `npm run factory -- serve --executor claude --budget 5`; `claude` does not start without a budget.

Then open <http://127.0.0.1:4177/>. `serve` builds the panel into `panel/dist` on every start, so no separate build step is needed; if the build fails, the server does not start. The controller serves that build at its root. The preview server listens on `127.0.0.1:4178` (`--preview-port` changes it). Both servers accept loopback hosts only.

A run needs a clean working tree; only changes under `evidence/`, the demo record, do not count (see [factory.md](factory.md) and [isolation.md](isolation.md)). The panel does not ask for a checker digest: the controller computes it from the snapshot of `HEAD` when the run is created and the panel shows it, with its source `auto`, once the run exists. An `auto` digest records which checker was used; it is not a human review.

```
git status --short                                   # must print nothing
```

For panel development, `npm run dev -w panel` serves the page with live reload and proxies the API to a controller on port 4177.

## The four screens

The panel has a dark theme. Its header carries the product name and three links: **Run panel** (the four screens below), **[Runs](#runs)** and **[Demo record](#demo-record)**. The component preview keeps a white background, so the component looks as it does on its own page. On a narrow screen a wide table scrolls inside its frame, not the whole page.

The screen follows the run status reported by the controller; reloading the page keeps following the same run (the run id is in the URL, `#run=<id>`).

**Run panel** always opens a new order, from any page and whatever run was open. Leaving a run this way does not stop or change it, also while it is being executed: open it again from [Runs](#runs).

### 1. Order

1. Choose the component. It is a dropdown of the components the controller reports as supported (`GET /components`, read from the checker; today only "Button", which is preselected when it is the only one). If the list cannot be loaded the panel shows an error and does not let you create a run; reload the page once the controller answers.
2. Optionally write an **Instruction** (at most 2000 characters): what you want in your own words, for example `Label the button "Pay" and make it red`. There are no other fields: no text, colour, size or stack controls, and no digest field.
3. Press **Create run**. While the controller has not answered, the button reads "Creating run…" and cannot be pressed again; the other buttons that send a request work the same way ("Saving…", "Starting…", "Accepting…", "Declining…").

The order and the card name the active executor (`Executor: claude.`). Only `claude` can act on an instruction. With the default `stub` executor, which calls no model, the screen says so and the instruction field is disabled; restart the factory with `--executor claude` to order one (see [factory.md](factory.md#executors)). A run without an instruction can be created with either. If the executor cannot be read, the panel shows an error and neither creates nor runs a card.

No automated check verifies the instruction; you verify it yourself on the result screen.

### 2. Requirement card

1. The card shows the component's name (fixed by the order), the instruction, its version (a hash), a badge (**Approved** or **Not approved**) and the checker digest with its source (automatic), read-only.
2. Below the instruction the panel lists, read-only, **the checks that will verify the result**: the id and title of every check the checker runs for the component (`build`, the component's own checks and the shared ones), as the controller reports them. You cannot add, remove or reword a check; they are code in the checker. If they cannot be read, the panel shows an error and the card cannot be approved.
3. Change the instruction if needed and press **Save card changes**: this creates a new version and voids any earlier approval.
4. **Approve and run** approves exactly the version on screen, then starts the run. It is disabled while there are unsaved edits, while the checks or the executor cannot be read, and while the card has an instruction that the executor cannot follow (for example a run created before a restart). In that case press **Remove instruction**, then **Save card changes**.

The factory does not compare screenshots: there is no reference-image mechanism, so no visual check exists and none is shown.

### 3. Run

Shows the current stage, an activity indicator with the time spent in that stage (`Working, 1 min 5 s in this stage`; counted from the start of the stage, so a reload does not restart it; it is not the run's [time limit](factory.md#configuration), which counts over the whole execution; above it, `Run time: 3 min 5 s of 10 min` shows the time since execution started against that limit), the attempt number with its limit (`2 of 3`: the initial attempt plus two fixes, then a human decides), the [cost](#cost), a preview of the built component, the [attempt tables](#progress-table), the **Event log** and a **Stop run** button.

The **Event log** is collapsed until you open it. It lists what the controller reported, in order (`build passed`, `focus-reachable failed (...)`, `Attempt 1: executor edits src/button/button.css`). The agent's own conversation is never shown, apart from the remark before an edit in the [code drawer](#code-drawer). The preview is a sandboxed iframe served from the separate preview port; it appears after the first build. **Stop run** shows "Stopping…" until the controller reports `stopped`.

### 4. Result

Shows the verdict, the count of passed, failed and not run checks of the latest attempt, the [attempt tables](#progress-table), the [cost](#cost), the verified commit SHA, the built component and, after a green run, the human decision. A check that did not run (for example the browser checks after a failed build) is counted as "not run", never as passed.

- **Instruction:** when the card has one, it is shown above the human decision. It is not a row of the table and is not counted as passed. No automated check verifies it, and the heading and text follow the run status:

  | Run | Heading | Text under the instruction |
  |---|---|---|
  | Awaiting acceptance | `Instruction, verified by you` | `No automated check verified this instruction. Compare the component with it yourself before accepting.` |
  | Accepted | `Instruction, accepted by you` (green mark) | `You accepted the component with this instruction. No automated check verified it.` |
  | Declined | `Instruction, declined by you` | `You declined the component. No automated check verified this instruction.` |
  | Any other | `Instruction` | `No automated check verified this instruction.` |

  "Accepted" records your decision only, not that you compared the component with the instruction.
- **Component:** the same sandboxed preview as on the Run screen. Without a verified build there is no preview, and the screen says so.
- **Component folder:** after a passed run, `Component folder: runs/<run-id>/component/` and the list of its files (see [factory.md](factory.md#result)). A run without a result states no folder.
- The screen lists no changed files and shows no code and no diff until you open one.

### Progress table

The `Duration` above each table grows while that attempt runs. The Result screen also shows `Total run time: 1 min 20 s`: from the start of execution until the run ended, without the wait for your decision.

The Run and Result screens show the same view: **one table per started attempt**, growing downward as the run goes on. A row appears when its step starts: the executor start, each file the executor reads, searches or edits, and each check. **A file has one row per attempt**, however often the executor acted on it: it stands where the file first appeared and reads `edits` if any action was an edit, else `reads`, else `searches`. Every row is numbered and names the responsible file. While the run is active, the latest table ends with an unnumbered row with a spinner that says what is working (for example `Executor is writing the component`). For example, a first attempt with the `claude` executor:

**Attempt 1** · Verdict: failed · Duration: 1 min 12 s

| # | Step | File | Status |
|---|---|---|---|
| 1 | Executor started | factory/executors/claude.ts | finished |
| 2 | reads | src/button/Button.tsx | |
| 3 | edits | src/button/button.css | |
| 4 | build | checker/lib/checks/build.mjs | passed |
| 5 | focus-reachable | checker/components/button/checks/focus-reachable.mjs | failed |
| 6 | a11y-scan | checker/lib/checks/a11y-scan.mjs | passed |

- The event log still lists every single action, so a file read once and edited three times has four entries there and one row here.
- A check row reads `checking` while the checker runs it, then `passed`, `failed` or `not run` as the checker reported it. Rows appear one by one; a check that has not started has no row. A row reads `-` when it got no result, for example because the run was stopped.
- With the `stub` executor there are no file rows: the table has the executor start and the checks.
- The **verdict** above each table reads `invalid` for an invalid attempt, even if its checks passed.
- Once two valid attempts have results, **Change between attempts** compares the checks of the two latest:

  | Check | Attempt 1 | Attempt 2 | Change |
  |---|---|---|---|
  | build | passed | passed | = |
  | focus-reachable | failed | passed | fixed |

  `Change` is `fixed`, `broken`, `still failing` or `=`, and `-` when either attempt has no `passed` or `failed` result. It compares reported results; it is not a new verdict.
- Below the tables, **Reasons** lists why checks failed or did not run, for every attempt, for example `focus-reachable, attempt 1: Button was not reachable by Tab within 20 presses`.

#### Code drawer

The file name in a row is a button that opens its code in a drawer on the right, with highlighting and line numbers. The drawer lies over the page, which keeps its place and width and is dimmed by an overlay. Nothing behind the overlay can be clicked until the drawer is closed. The [diff](#code-diff) and [evidence](#evidence) links under a table open in the same drawer. It shows one file at a time. The tables keep updating while it is open. **Close**, `Escape` or a click on the overlay closes it. The overlay blocks the mouse only: the keyboard can still move to the page behind it.

| Row | The drawer shows |
|---|---|
| A check | The file of that check only (`build` is its definition and the function that runs the build). |
| Executor started | The executor's adapter code, and **Show the task of attempt N** for the task it was given. |
| edits | **The whole file** as one diff of what the attempt kept: every line, removed ones marked `-`, added ones `+`, unchanged ones unmarked, with the line numbers of the new version, scrolled to the first change. A new file has every line marked `+`. Above it, what it is compared with and, under **Executor said**, the remarks. |
| reads, searches | Nothing: the row only names the file. |

For example, after the executor changed one color in `src/button/button.css`:

```
Compared with attempt 1
  1    .save-button {
     -   background: #888888;
  2  +   background: #1d4ed8;
  3    }
```

**Limits of the file view:**

- A file opens only once its attempt is committed, which happens when the executor has finished. Until then the row only names the file.
- It shows what was kept, not what was asked for. A refused or discarded edit does not appear; if the attempt left the file unchanged, the drawer says so. The requested content stays in the run's `edits.jsonl`.
- Runs recorded without `full.patch` say that the whole file was not recorded. **Show diff** still shows the change.

**Executor said** quotes the last message the executor wrote before each edit of the file, in the order of the edits and each distinct one once. It quotes the executor as written, so it may be in another language, be wrong, or be about an earlier step, for example when it read files after writing it. The `stub` executor and runs recorded before remarks were kept have none. A remark that was too long is shown in part, and the drawer says so.

Check and executor code is shown as committed when the run started, so a later change of the checker does not change what an old run shows. When it cannot be read (for example the commit is missing in a shallow clone) the drawer says so and shows nothing else. The check code of runs recorded before each check had its own file cannot be opened.

#### Code diff

**Show diff** under an attempt's table opens the recorded diff of that attempt in the drawer, compared with the version before it: attempt 1 with the version the run started from, attempt 2 with attempt 1. Added and removed lines are marked, for example:

```
Attempt 2: code diff
Compared with attempt 1
-    <div className="btn" onClick={onClick}>
+    <button type="button" className="btn" onClick={onClick}>
```

A diff belongs to an attempt, not to a single check. An attempt without a commit offers none; an empty diff is stated as `Attempt 2 changed nothing.` The diff is loaded only when you open it and shown as plain text.

#### Evidence

The file links under an attempt's table open its evidence in the drawer, for example **report.md** under attempt 1 opens it under the heading `Attempt 1: report.md`. The files are `task.md`, `feedback.md` (fix attempts only), `report.md`, `report.json`, `checker.log` and `sha.txt`. A file is offered only once it has been written; a file that cannot be read shows an error. Executor logs are not offered. They are shown as text with line numbers; `.md` and `.json` files are highlighted, and Markdown is not rendered.

### Cost

The Run and Result screens list what each attempt cost and the total next to the run budget (a run without one, as with the `stub`, shows no budget), for example:

```
Cost (estimate)
Attempt 1: about $0.10
Attempt 2: about $0.20
Total: about $0.30 of the $5.00 budget.
```

The amounts are **estimates** reported by Claude Code at list prices, not a bill; with a subscription token nothing is charged per run. A cost that is not known (the attempt was stopped, the executor reported nothing, or the run was recorded before costs were) is shown as `unknown`, never as zero, and the total then reads `at least $0.10`. With the default `stub` executor the screen says `No model was called`. Tokens are recorded in `run.json` (see [factory.md](factory.md#activity-and-usage)) and are not shown.

## Seeded defect

Start the panel with the [seeded defect mode](factory.md#seeded-defect-mode) to show the factory giving up:

```
npm run factory -- serve --seed-defect
```

Create a run and press **Approve and run**: all three attempts are rejected (`focus-reachable` failed) and the result screen reads **Handed to a human**.

A label, `Seeded defect. The defect is injected on purpose; it is not an agent mistake.`, is shown:

- on the order and card screens while the server is in this mode;
- on the run and result screens of a seeded run, also after the server is restarted without the flag.

On the [Runs](#runs) page a seeded run has a `Seeded defect` mark under its status. There is no switch for the mode in the panel: it is chosen by whoever starts the server.

## Runs

**Runs** in the header (<http://127.0.0.1:4177/#runs>) lists every run stored in `runs/`, newest first, for example:

| Started (UTC) | Run | Component | Instruction | Attempts | Status |
|---|---|---|---|---|---|
| 2026-12-22 15:51 | run-20261222-155127-6ea460 | button | Make it blue | 1 | Checks passed, awaiting human acceptance |
| 2026-12-22 15:46 | run-20261222-154615-c94d9c | button | - | 1 | Declined by a human |

Select a run id to open the run on the screen that matches its status, with the same actions as when you followed it: **Approve and run** for a run that has not started, **Stop run** for one in progress, **Accept** or **Decline** for one awaiting your decision. A decided run shows the decision and offers no new one. The list is loaded when the page opens; reload to refresh it.

- **`not running in this server`** under a status marks a run that is stored as in progress but that this server is not executing: the server was restarted during the run, or the run was started by the CLI in another process. It does not mean the run has ended. Its run screen still shows it as working; if nothing else is executing it, **Stop run** closes it.
- A run whose record cannot be read is listed with its id and `The record of this run cannot be read.` It cannot be opened; the other runs are listed as usual.
- The page has no filters, search or deletion. To remove a run, delete its folder in `runs/`.

## Demo record

**Demo record** in the header (<http://127.0.0.1:4177/#demo>) shows the run recorded in [`evidence/`](demo.md) without starting one: the seeded-defect statement, the run id, its final status, the attempt tables with code, diffs and evidence, and the summary (`demo.md`). The defect was seeded on purpose and is not an agent mistake. The page is read-only: there is nothing to accept, decline, stop or start, and no preview, because the record keeps no builds.

It reads the files on disk, so after `npm run demo -- --overwrite` a reload shows the new record. Without a record the page says so and names `npm run demo`.

## Status meanings

| Shown | Meaning |
| --- | --- |
| Checks passed, awaiting human acceptance | All executed checks passed on the verified commit. Nothing is accepted: press **Accept** or **Decline**; neither is preselected. |
| Accepted by a human / Declined by a human | The decision you recorded. The panel never publishes anything. |
| Handed to a human | The attempt limit was reached without passing the checks, the run's time limit expired, or the executor changed nothing in the component for a card with an instruction. When the time limit expired the screen says `The time limit of 600 seconds expired before the run finished. The run is handed to a human.` When nothing was changed the screen says `The executor changed nothing in the component (exit code …), so the instruction was not carried out and no check was run.`, and there is no **Accept**. |
| Environment error | The checker could not run. This is not a detected defect and says nothing about the component. |
| Isolation violation | The checker snapshot or the approved digest did not verify; the result cannot be trusted. |
| Stopped | A human stopped the run; nothing was accepted. |

Automated accessibility checks cover only a subset of problems; a green run does not prove the component is fully accessible.

## Worked example: the "Save" button

With the committed project (clean working tree):

1. Start the factory with `npm run factory -- serve --budget 5 --executor claude` and open <http://127.0.0.1:4177/>. Order: component "Button", instruction `Label the button "Pay" and make it red` (leave it empty to verify the button as it is, which also works with the default stub).
2. Press **Create run**.
3. Read the card and its checks, see **Not approved**, press **Approve and run**.
4. On the run screen watch the files the executor reads and edits, then `build` and each browser check appear one by one. Click a file name to see the code behind a row. If a check fails, the next attempt starts (up to two fixes).
5. On the result screen the tables show every step of each attempt and the comparison shows what the fix changed. After a green run look at the component preview and the cost, open the report if you need it, then check that the button does what your instruction says, then press **Accept** or **Decline**.

## Read-only endpoints the panel uses

Besides the API in [factory.md](factory.md), the controller serves the panel and these read-only routes:

| Endpoint | Purpose |
| --- | --- |
| `GET /components` | The supported components for the dropdown (see [factory.md](factory.md)). |
| `GET /executor` | The active executor and whether it can follow an instruction. |
| `GET /runs` | The list on the Runs page (see [factory.md](factory.md#local-api)). |
| `GET /` and other paths outside `/runs`, `/components`, `/executor` and `/demo` | The built panel (`panel/dist`), `index.html` as the fallback. |
| `GET /runs/:id/attempts/:n/evidence/:file` | `report.md`, `report.json`, `diff.patch`, `full.patch`, `checker.log`, `sha.txt`, `task.md` or `feedback.md` (text). Executor logs, the raw executor stream and settings are not served. |
| `GET /runs/:id/results` | Also carries `previewUrl`, `null` until a build exists. |
| `GET /demo`, `/demo/results`, `/demo/events`, `/demo/summary` | The record in `evidence/`: run record, results, events and `demo.md`. `404` when there is no record. |
| `GET /runs/:id/code/...`, `/runs/:id/attempts/:n/edits/:k` and the same under `/demo` | The code behind a row (see [factory.md](factory.md#local-api)). |
| `GET /demo/attempts/:n/evidence/:file` | The same files as for a run. No executor logs; any method other than `GET` under `/demo` is refused (`405`). |

## Tests

```
npm test -w panel          # component and store tests (jsdom)
npm run test:e2e -w panel  # one browser flow: order, card, approve, a rejected attempt, a passing attempt, accept
```

The end-to-end flow starts a real controller over a throw-away git repository with a scripted executor that changes a file (no model call) and a scripted checker; it needs `npx playwright install chromium` once. It does not exercise the real checker.
