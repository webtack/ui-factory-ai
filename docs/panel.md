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

For panel development, `npm run dev -w panel` serves the page with live reload and proxies `/runs` to a controller on port 4177.

## The four screens

The screen follows the run status reported by the controller; reloading the page keeps following the same run (the run id is in the URL, `#run=<id>`).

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

Shows the current stage, an activity indicator with the time spent in that stage (`Working, 1 min 5 s in this stage`; counted from the start of the stage, so a reload does not restart it, and it is not a time limit), the attempt number with its limit (`2 of 3`: the initial attempt plus two fixes, then a human decides), the [cost](#cost), a preview of the built component, the progress as readable events (`build passed`, `focus-reachable failed (...)`) and a **Stop run** button. While `claude` works, the progress also names each file it reads, searches or edits (`Attempt 1: executor edits src/button/button.css`). The agent's own conversation and file contents are never shown. The preview is a sandboxed iframe served from the separate preview port; it appears after the first build. **Stop run** shows "Stopping…" until the controller reports `stopped`.

### 4. Result

Shows the verdict, the checks of the latest attempt with the status `passed`, `failed` or `not run`, the [cost](#cost), the verified commit SHA, the built component, the links to the evidence and, after a green run, the human decision. A check that did not run (for example the browser checks after a failed build) is counted as "not run", never as passed.

- **Checks table:** the columns are **Check** and **Status**. A **Reason** column is added only when at least one check has a reason (it failed or did not run).
- **Instruction:** when the card has one, it is shown above the human decision. It is not a row of the checks table and is not counted as passed. No automated check verifies it, and the heading and text follow the run status:

  | Run | Heading | Text under the instruction |
  |---|---|---|
  | Awaiting acceptance | `Instruction, verified by you` | `No automated check verified this instruction. Compare the component with it yourself before accepting.` |
  | Accepted | `Instruction, accepted by you` (green mark) | `You accepted the component with this instruction. No automated check verified it.` |
  | Declined | `Instruction, declined by you` | `You declined the component. No automated check verified this instruction.` |
  | Any other | `Instruction` | `No automated check verified this instruction.` |

  "Accepted" records your decision only, not that you compared the component with the instruction.
- **Component:** the same sandboxed preview as on the Run screen. Without a verified build there is no preview, and the screen says so.
- **Component folder:** after a passed run, `Component folder: runs/<run-id>/component/` and the list of its files (see [factory.md](factory.md#result)). A run without a result states no folder.
- **Evidence:** links to `report.md`, `report.json` and `checker.log` of the verified attempt. The screen shows no diff and no list of changed files; the diff of each attempt is kept in `runs/<run-id>/attempts/<n>/diff.patch`.

### Cost

The Run and Result screens list what each attempt cost and the total next to the run budget (a run without one, as with the `stub`, shows no budget), for example:

```
Cost (estimate)
Attempt 1: about $0.10
Attempt 2: about $0.20
Total: about $0.30 of the $5.00 budget.
```

The amounts are **estimates** reported by Claude Code at list prices, not a bill; with a subscription token nothing is charged per run. A cost that is not known (the attempt was stopped, the executor reported nothing, or the run was recorded before costs were) is shown as `unknown`, never as zero, and the total then reads `at least $0.10`. With the default `stub` executor the screen says `No model was called`. Tokens are recorded in `run.json` (see [factory.md](factory.md#activity-and-usage)) and are not shown.

## Status meanings

| Shown | Meaning |
| --- | --- |
| Checks passed, awaiting human acceptance | All executed checks passed on the verified commit. Nothing is accepted: press **Accept** or **Decline**; neither is preselected. |
| Accepted by a human / Declined by a human | The decision you recorded. The panel never publishes anything. |
| Handed to a human | The attempt limit was reached without passing the checks, or the executor changed nothing in the component for a card with an instruction. In the second case the screen says `The executor changed nothing in the component (exit code …), so the instruction was not carried out and no check was run.`, and there is no **Accept**. |
| Environment error | The checker could not run. This is not a detected defect and says nothing about the component. |
| Isolation violation | The checker snapshot or the approved digest did not verify; the result cannot be trusted. |
| Stopped | A human stopped the run; nothing was accepted. |

Automated accessibility checks cover only a subset of problems; a green run does not prove the component is fully accessible.

## Worked example: the "Save" button

With the committed project (clean working tree):

1. Start the factory with `npm run factory -- serve --budget 5 --executor claude` and open <http://127.0.0.1:4177/>. Order: component "Button", instruction `Label the button "Pay" and make it red` (leave it empty to verify the button as it is, which also works with the default stub).
2. Press **Create run**.
3. Read the card and its checks, see **Not approved**, press **Approve and run**.
4. On the run screen watch the files the executor reads and edits, then `build passed` and each browser check. If a check fails, the next attempt starts (up to two fixes).
5. On the result screen the table lists every check with its status. After a green run look at the component preview and the cost, open the report if you need it, then check that the button does what your instruction says, then press **Accept** or **Decline**.

## Read-only endpoints the panel uses

Besides the API in [factory.md](factory.md), the controller serves the panel and these read-only routes:

| Endpoint | Purpose |
| --- | --- |
| `GET /components` | The supported components for the dropdown (see [factory.md](factory.md)). |
| `GET /executor` | The active executor and whether it can follow an instruction. |
| `GET /` and other paths outside `/runs`, `/components` and `/executor` | The built panel (`panel/dist`), `index.html` as the fallback. |
| `GET /runs/:id/attempts/:n/evidence/:file` | `report.md`, `report.json`, `diff.patch`, `checker.log`, `sha.txt`, `task.md` or `feedback.md` (text). Executor logs, the raw executor stream and settings are not served. |
| `GET /runs/:id/results` | Also carries `previewUrl`, `null` until a build exists. |

## Tests

```
npm test -w panel          # component and store tests (jsdom)
npm run test:e2e -w panel  # one browser flow: order, card, approve, a rejected attempt, a passing attempt, accept
```

The end-to-end flow starts a real controller over a throw-away git repository with a scripted executor that changes a file (no model call) and a scripted checker; it needs `npx playwright install chromium` once. It does not exercise the real checker.
