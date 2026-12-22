# Design

## Context

See proposal.md. The panel already holds everything the table needs: `check-result` events (replayed in full on attach, so a reload keeps them), `executor-*` events, `run.attempts` (verdict, `invalid`, `startedAt`, `finishedAt`) and `GET /components` (check ids of the component).

## Goals / Non-Goals

**Goals:** one component used by both screens.

**Non-Goals:** the reference's task queue, counters, side drawer and language switch, a light theme, a diff per check, a diff viewer with file tree or side-by-side view, a list of past runs, a preview of the demo record (it keeps no preview builds), a cost row (the cost summary already shows cost per attempt), per-check progress while the checker runs.

## Decisions

- **Events are the source of check results** on both screens. `results.attempts[].report` would need a second code path and is absent while a run is active. A `check-result` event is logged for every check of the report.
- **Rows come from the component's check list, then any other ids found in events.** If `GET /components` fails, rows come from events alone; the table stays usable.
- **Results appear per attempt, not per check.** The controller logs them after the checker exits, so cells read `checking` until then. Streaming single checks would change the checker and the controller.
- **The change is derived in the panel** from two statuses. It is a comparison of reported results, not a new verdict, so the controller stays unchanged.
- **The diff is per attempt**, read from the existing evidence route (`diff.patch`). Nothing records which lines fixed which check, so a per-check diff would be invented. The panel learns that a diff exists from the attempt's commit SHA and fetches it when opened.
- **Plain rendering:** one `<pre>`, lines marked by their first character, inserted as text (never as HTML). No diff library.
- **Evidence opens in the same viewer as the diff**, through the same evidence route and allow-list, so nothing new becomes readable for a run.
- **The demo record has its own routes** (`GET /demo`, `/demo/results`, `/demo/events`, `/demo/summary`, `/demo/attempts/:n/evidence/:file`), shaped like the run routes, so the panel reuses the table and viewer. Adding it to `runs/` was rejected: it would look like a local run that can be decided. It is read from disk, so a local `npm run demo -- --overwrite` changes what is shown.
- **Restyle in `panel/src/styles.css` with CSS variables**, no UI library or web fonts. Palette taken from the reference: background `#090d13`, surface `#0e151f`, raised `#141e2a`, border `#273341`, text `#e2eaf4`, muted `#9caec4`, link `#98caff`, accent `#72e4bd`, warning `#ffcb7e`, error `#ff9393`; system UI font, monospace for ids, SHAs and code. Header with the product name and links to the run panel and `Demo record`; wider content area for the table.
- **The preview frame keeps a white background**, so the component is judged as it looks on its own page, not on the panel's theme.
- **Status is never color alone:** pills and cells keep their words.
- **Reasons as a list below the table**, not a column: several attempts would need one reason column each.

## Risks / Trade-offs

- [A dark theme hides low-contrast text] -> text and status colors are checked for at least 4.5:1 against their background.
- [A restyle breaks selectors in tests] -> roles, labels and `data-testid` values stay.
- [The diff shows file contents written by the executor] -> it is rendered as text only; executor logs and the agent conversation stay hidden.
- [A large diff] -> it is loaded on demand and shown in a scrolling box.
- [The event payload is untyped] -> one function turns events into cells and is unit tested.
- [`Change` hides attempt 1 when there are three] -> all attempt columns stay visible; the column only summarizes the last step.
