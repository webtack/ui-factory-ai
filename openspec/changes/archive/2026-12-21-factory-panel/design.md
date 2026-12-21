# Design

## Context

The panel is a client of the controller API and event stream (`factory-run-control`). It holds no business rules: statuses and limits come from the controller. Requirements are in the spec.

## Goals / Non-Goals

**Goals:**
- Three views that mirror `docs/goal.md` screens 1 to 3.
- Status wording that cannot be read as stronger than the evidence.

**Non-Goals:**
- Authentication, multi-user, run history browsing beyond the current run, theming.
- Streaming the agent's conversation.

## Decisions

- **React + TypeScript + Vite**, same toolchain as the component: no second stack to maintain. Alternative (plain HTML + HTMX) rejected: live updates and state are simpler in React here.
- **State:** a single store fed by an initial fetch plus the SSE stream; the view derives everything from the controller's status, never from local guesses.
- **Preview:** an `iframe` of the demo build, served read-only by a preview server on a separate loopback port, sandboxed (`sandbox="allow-scripts"`, no `allow-same-origin`, plus a `Content-Security-Policy: sandbox` header) so previewed code cannot reach the panel. The workspace is removed after the run, so the controller copies the checker's build (`dist/`) into `attempts/<n>/preview/` after each check; the preview appears after the first build.
- **Served by the controller** from `panel/dist`, so one process and one port pair for the whole system.
- **Testing:** component tests with Testing Library for the wording rules (not-run, awaiting acceptance); one Playwright end-to-end flow with the stub executor covering order, approve, run, result, accept.

## Risks / Trade-offs

- Previewing agent-written code in an iframe → sandbox attribute, loopback only, and the preview is the demo page only.
- SSE reconnects may drop events → on reconnect the panel refetches the full event log from the API.
