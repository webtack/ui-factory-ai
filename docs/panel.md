# Factory panel

The panel is a small web page for the factory controller (see [factory.md](factory.md)). You order a component, watch the run and judge the result instead of reading logs. It is a thin client: every status, limit and decision comes from the controller, and it uses the controller's local API only.

## Start

Requires Node.js 22.12 or newer and `npm install` (the panel is the npm workspace `panel/`).

```
npm run build -w panel                     # once, and after changing panel/
npm run factory -- serve --budget 5        # API, panel and preview server
```

Then open <http://127.0.0.1:4177/>. The controller serves the panel build (`panel/dist`) at its root; if the build is missing, `GET /` answers `404` with the hint to build it. The preview server listens on `127.0.0.1:4178` (`--preview-port` changes it). Both servers accept loopback hosts only.

A run needs a clean working tree (see [factory.md](factory.md) and [isolation.md](isolation.md)). The panel does not ask for a checker digest: the controller computes it from the snapshot of `HEAD` when the run is created and the panel shows it, with its source `auto`, once the run exists. An `auto` digest records which checker was used; it is not a human review.

```
git status --short                                   # must print nothing
```

For panel development, `npm run dev -w panel` serves the page with live reload and proxies `/runs` to a controller on port 4177.

## The four screens

The screen follows the run status reported by the controller; reloading the page keeps following the same run (the run id is in the URL, `#run=<id>`).

### 1. Order

1. Choose the component. It is a dropdown of the components the controller reports as supported (`GET /components`, read from the checker; today only "Button", which is preselected when it is the only one). If the list cannot be loaded the panel shows an error and does not let you create a run; reload the page once the controller answers.
2. Optionally write an **Instruction** (at most 2000 characters): what you want in your own words, for example `Label the button "Pay" and make it red`. There are no other fields: no text, colour, size or stack controls, and no digest field.
3. Press **Create run**.

The order and the card name the active executor (`Executor: claude.`). Only `claude` can act on an instruction. With the default `stub` executor, which calls no model, the screen says so and the instruction field is disabled; restart the factory with `--executor claude` to order one (see [factory.md](factory.md#executors)). A run without an instruction can be created with either. If the executor cannot be read, the panel shows an error and neither creates nor runs a card.

No automated check verifies the instruction; you verify it yourself on the result screen.

### 2. Requirement card

1. The card shows the component's name (fixed by the order), the instruction, its version (a hash), a badge (**Approved** or **Not approved**) and the checker digest with its source (automatic), read-only.
2. Below the instruction the panel lists, read-only, **the checks that will verify the result**: the id and title of every check the checker runs for the component (`build`, the component's own checks and the shared ones), as the controller reports them. You cannot add, remove or reword a check; they are code in the checker. If they cannot be read, the panel shows an error and the card cannot be approved.
3. Change the instruction if needed and press **Save card changes**: this creates a new version and voids any earlier approval.
4. **Approve and run** approves exactly the version on screen, then starts the run. It is disabled while there are unsaved edits, while the checks or the executor cannot be read, and while the card has an instruction that the executor cannot follow (for example a run created before a restart). In that case press **Remove instruction**, then **Save card changes**.

The factory does not compare screenshots: there is no reference-image mechanism, so no visual check exists and none is shown.

### 3. Run

Shows the current stage, the attempt number with its limit (`2 of 3`: the initial attempt plus two fixes, then a human decides), a preview of the built component, the progress as readable events (`build passed`, `focus-reachable failed (...)`) and a **Stop run** button. The agent's own conversation is never shown. The preview is a sandboxed iframe served from the separate preview port; it appears after the first build. **Stop run** shows "Stopping…" until the controller reports `stopped`.

### 4. Result

Shows the verdict, the checks of the latest attempt with the status `passed`, `failed` or `not run`, the verified commit SHA, the built component, the files the executor changed and, after a green run, the human decision. A check that did not run (for example the browser checks after a failed build) is counted as "not run", never as passed.

- **Instruction:** when the card has one, it is shown next to **Accept** and **Decline** with the statement that no automated check verified it. It is not a row of the checks table and is not counted as passed. Compare the component with it before you accept.
- **Component:** the same sandboxed preview as on the Run screen and a line `Component source: src/button/Button.tsx`, the source file the component declares in the checker (returned by `GET /components`). Without a verified build there is no preview, no source line, and the screen says so.
- **Component folder:** after a passed run, `Component folder: runs/<run-id>/component/` and the list of its files (see [factory.md](factory.md#result)). A run without a result states no folder.
- **Changed by the executor:** the files the executor changed with their added and removed line counts (a binary or renamed file is listed without counts). Only changes inside the component folder are kept, so only those appear. Paths under `checker/` are filtered out because runs recorded earlier show the checker as removed in their diff. When nothing changed, the screen says "The executor changed no files."
- **Technical details:** a block that is closed until you open it. It holds the **full diff** (every path, nothing filtered) and the links to the evidence (`report.md`, `report.json`, `checker.log`).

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
4. On the run screen watch `build passed`, then each browser check. If a check fails, the next attempt starts (up to two fixes).
5. On the result screen the table lists every check with its status. After a green run look at the component preview and its source path, read the list of files changed by the executor (open **Technical details** for the full diff and the report), then check that the button does what your instruction says, then press **Accept** or **Decline**.

## Read-only endpoints the panel uses

Besides the API in [factory.md](factory.md), the controller serves the panel and these read-only routes:

| Endpoint | Purpose |
| --- | --- |
| `GET /components` | The supported components for the dropdown (see [factory.md](factory.md)). |
| `GET /executor` | The active executor and whether it can follow an instruction. |
| `GET /` and other paths outside `/runs`, `/components` and `/executor` | The built panel (`panel/dist`), `index.html` as the fallback. |
| `GET /runs/:id/attempts/:n/diff` | The diff of one attempt (text); the panel turns it into the list of files changed by the executor (without `checker/` paths) and shows the text under Technical details. |
| `GET /runs/:id/attempts/:n/evidence/:file` | `report.md`, `report.json`, `diff.patch`, `checker.log`, `sha.txt`, `task.md` or `feedback.md` (text). Executor logs and settings are not served. |
| `GET /runs/:id/results` | Also carries `previewUrl`, `null` until a build exists. |

## Tests

```
npm test -w panel          # component and store tests (jsdom)
npm run test:e2e -w panel  # one browser flow: order, card, approve, a rejected attempt, a passing attempt, accept
```

The end-to-end flow starts a real controller over a throw-away git repository with a scripted executor that changes a file (no model call) and a scripted checker; it needs `npx playwright install chromium` once. It does not exercise the real checker.
