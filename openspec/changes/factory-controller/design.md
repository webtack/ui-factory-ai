# Design

## Context

Requirements are in the two specs of this change. The controller sits between the human (CLI or panel), the executor agent and the checker. It depends on `checker-isolation` (snapshot, workspace, policy) and `acceptance-checker` (command, exit codes, report). The attempt limit is one initial attempt plus two fixes, configurable as `maxFixAttempts`; the approved specs of this change are the authority, not the seed documents.

## Goals / Non-Goals

**Goals:**
- An explicit state machine whose illegal transitions are impossible.
- Everything testable without a model through the stub executor.

**Non-Goals:**
- The independent reviewer role, parallel runs, queues, remote deployment, authentication beyond loopback binding.

## Decisions

- **State machine:** `draft -> awaiting-approval -> approved -> executing -> checking -> {passed-awaiting-human | rejected -> executing | handed-to-human | environment-error | isolation-violation | stopped}`; after `passed-awaiting-human`: `accepted | declined`. Implemented as a pure transition function plus an effectful runner, so transitions are unit-testable.
- **Persistence:** plain files under `runs/<run-id>/` (JSON and JSONL), no database. Simple, inspectable in the video, committable as evidence.
- **Executor contract:** a command with environment inputs (`FACTORY_WORKSPACE`, `FACTORY_TASK_FILE`, `FACTORY_PREVIOUS_REPORT`). Real executor: `claude -p` with generated restricted settings and a budget flag; stub: scripted file edits chosen by test fixtures.
- **Planner:** same contract with a different prompt, output validated with `zod` into a card schema. If it fails validation the human edits the card manually; the human can always bypass the planner.
- **Attempt commits:** the controller, not the agent, commits workspace changes to a `factory/<run-id>` branch, so SHAs are produced by trusted code.
- **API:** Node HTTP server on 127.0.0.1, JSON endpoints plus Server-Sent Events for the event stream. Chosen over WebSockets for simplicity.
- **No time limit:** by owner decision a run is bounded only by the attempt limit (and the budget). There is no run deadline and no per-process timeout; stop kills the process group.
- **Budget:** required config value `budgetUsd`, passed to the executor CLI's own budget option (name confirmed during implementation) and checked by the controller.

## Risks / Trade-offs

- Executor CLI flags may change → isolated behind the executor adapter; the stub keeps tests independent.
- Killing process groups on macOS/Linux only → documented; Windows not supported.
- Planner output may be poor → human approval gate is the control, not the planner.
- File-based persistence is not concurrency-safe → one run at a time, enforced.
