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

## The three screens

The screen follows the run status reported by the controller; reloading the page keeps following the same run (the run id is in the URL, `#run=<id>`).

### 1. Order

1. Type the request, choose the component and the stack. The component is a dropdown of the components the controller reports as supported (`GET /components`, read from the checker; today only "Button", which is preselected when it is the only one). If the list cannot be loaded the panel shows an error and does not let you create a run; reload the page once the controller answers. When the component declares parameters, the screen shows them below the dropdown, pre-filled with the defaults: a **Text** field, a **Background colour** and a **Text colour** choice offering exactly the palette the controller reports (white, navy, red, yellow) and a **Size** choice (small, normal, extra large). The values go on the card that is drafted for approval, and you can change them again on the card review (a change creates a new version and voids the approval). If the chosen text and background colours have a contrast ratio below 4.5:1, a **Low contrast** warning appears next to the controls. It never blocks the order: the checker (`param-contrast`) decides whether the pair is acceptable, and a rejected pair comes back as a failed check with the measured ratio. There is no digest field; after the run is created the screen shows the checker digest and its source (automatic), read-only.
2. Press **Draft the card** to let the planner draft the requirement card. If the planner is not available or its output is not a valid card, the panel shows the raw text and the error; tick **I write the requirement card myself**, fill the title and the requirements (one per line) and press **Create run with this card**.
3. The card is shown with its component (read-only: it is fixed by the order), its behaviour, constraints and acceptance criteria, its version (a hash) and a badge, **Approved** or **Not approved**. Edit it if needed and press **Save card changes**: this creates a new version and voids any earlier approval.
4. **Approve and run** approves exactly the version on screen, then starts the run. It is disabled while there are unsaved edits.

Reference image upload is not supported: no visual reference is given to the checker, so the visual comparison is reported as `not run`.

### 2. Run

Shows the current stage, the attempt number with its limit (`2 of 3`: the initial attempt plus two fixes, then a human decides), a preview of the built component, the progress as readable events (`build passed`, `focus-reachable failed (...)`) and a **Stop run** button. The agent's own conversation is never shown. The preview is a sandboxed iframe served from the separate preview port; it appears after the first build. **Stop run** shows "Stopping…" until the controller reports `stopped`.

### 3. Result

Shows the verdict, the checks of the latest attempt with the status `passed`, `failed` or `not run`, the verified commit SHA, the diff of that attempt, links to the evidence (`report.md`, `report.json`, `checker.log`) and, after a green run, the human decision. A check that did not run is counted as "not run", never as passed.

## Status meanings

| Shown | Meaning |
| --- | --- |
| Checks passed, awaiting human acceptance | All executed checks passed on the verified commit. Nothing is accepted: press **Accept** or **Decline**; neither is preselected. |
| Accepted by a human / Declined by a human | The decision you recorded. The panel never publishes anything. |
| Handed to a human | The attempt limit was reached without passing the checks. |
| Environment error | The checker could not run. This is not a detected defect and says nothing about the component. |
| Isolation violation | The checker snapshot or the approved digest did not verify; the result cannot be trusted. |
| Stopped | A human stopped the run; nothing was accepted. |

Automated accessibility checks cover only a subset of problems; a green run does not prove the component is fully accessible.

## Worked example: the "Save" button

With the committed project (clean working tree):

1. Open <http://127.0.0.1:4177/>. Order: "An accessible button", component "Button", stack "React + TypeScript (Vite)".
2. Tick "I write the requirement card myself" and enter the title `Accessible button` and the requirements from `factory/examples/card.json`, one per line. Press **Create run with this card**.
3. Read the card, see **Not approved**, press **Approve and run**.
4. On the run screen watch `build passed`, then each browser check. If a check fails, the next attempt starts (up to two fixes).
5. On the result screen the table lists every check; `visual-reference` reads "not run" because no reference image exists. After a green run read the diff and the report, then press **Accept** or **Decline**.

## Read-only endpoints the panel uses

Besides the API in [factory.md](factory.md), the controller serves the panel and these read-only routes:

| Endpoint | Purpose |
| --- | --- |
| `GET /components` | The supported components for the dropdown (see [factory.md](factory.md)). |
| `GET /` and other paths outside `/runs` and `/components` | The built panel (`panel/dist`), `index.html` as the fallback. |
| `GET /runs/:id/attempts/:n/diff` | The diff of one attempt (text). |
| `GET /runs/:id/attempts/:n/evidence/:file` | `report.md`, `report.json`, `diff.patch`, `checker.log`, `sha.txt`, `task.md` or `feedback.md` (text). Executor logs and settings are not served. |
| `GET /runs/:id/results` | Also carries `previewUrl`, `null` until a build exists. |

## Tests

```
npm test -w panel          # component and store tests (jsdom)
npm run test:e2e -w panel  # one browser flow: order, approve, a rejected attempt, a passing attempt, accept
```

The end-to-end flow starts a real controller over a throw-away git repository with the stub executor (no model call) and a scripted checker; it needs `npx playwright install chromium` once. It does not exercise the real checker.
