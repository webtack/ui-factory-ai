# Design

## Context

- `GET /runs` exists but the panel does not call it. It returns `{id, status, component, attempts, cardHash}` per run, oldest first, and one unreadable `run.json` fails the whole request.
- `#run=<id>` already attaches the store to any stored run, and the screen is derived from its status. Evidence, code and preview are read from the run directory.
- `#demo` is the existing pattern for a second page: `App` switches on the hash.

## Goals / Non-Goals

**Goals:** reach any stored run from the panel, reusing the existing screens.

**Non-Goals:** recovering interrupted runs automatically, changing the run record, live updates of the list.

## Decisions

- **Page at `#runs`**, switched in `App` like `#demo`. Rows are links to `#run=<id>`, so no new navigation code is needed. A router library is not justified for three pages.
- **Extend `GET /runs`** rather than have the panel fetch every run. New fields: `createdAt` (the `at` of the first history entry), `instruction`, `active` (`activeRunId === id`). An unreadable run is `{id, unreadable: true}`. The API keeps its oldest-first order and the panel reverses it.
- **The list is loaded when the page opens** (and on reload). No polling and no event stream: the run screen is where a run is followed.
- **Actions stay on the existing screens** (owner's decision). The controller's state machine already refuses illegal ones, so an old run needs no extra guard.
- **Interrupted runs are derived, not stored**: in-progress status and `active: false`. The server does not rewrite them, because another process (the CLI) may be executing the run.
- **Loading state**: when a run id is set, no run is loaded yet and there is no error, `App` shows a loading message. Today it falls through to the order form, which would flash on every selection from the list.
- **Start time is shown in UTC** (`YYYY-MM-DD HH:MM`), the same clock as the run id.

## Risks / Trade-offs

- [A run started through the CLI is marked "not running in this server" while it runs] -> the wording says only that; it does not say the run ended.
- [An interrupted run still shows a spinner on its run screen] -> accepted here; "Stop run" ends it. Changing that screen is out of scope.
- [The list reads every record on each request] -> fine for a local tool with tens of runs; pagination can be added later.
