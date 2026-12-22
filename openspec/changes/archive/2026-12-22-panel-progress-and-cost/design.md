# Design

## Context

`ClaudeExecutor` runs `claude -p` with the default text output; `ProcessTracker` pipes stdout and stderr into `executor.log`. The controller logs `executor-started` and `executor-finished` with nothing in between, and logs all `check-result` events after the checker exits. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:** one source (the executor's streamed output) for both activity and usage; old runs stay readable.

**Non-Goals:** live per-check progress (it needs a checker change); percentages or time estimates; aggregates across runs; cost in the CLI output.

## Decisions

- **`--output-format stream-json`** (with `--verbose` if the CLI requires it). `json` gives usage but only at the end, so it cannot show activity.
- **Two files per attempt.** Raw stdout goes to `executor.stream.jsonl`; `executor.log` keeps stderr and the final answer text, so it stays readable. The raw stream holds file contents, so it is not served by the API.
- **Line callback in `ProcessTracker`.** The adapter parses lines as they arrive. Parsing is tolerant: unknown or broken lines are ignored, because the format belongs to the CLI and may change.
- **Executor contract.** `ExecutorInput` gets an `onActivity` callback and `ExecutorResult` gets `usage`, one of `reported`, `unknown`, `no-model`. The controller turns activity into `executor-activity` events and stores `usage` on the attempt. An attempt without the field (older run) is shown as unknown.
- **Elapsed time is computed in the panel** from the timestamp of the last `status` event, so it survives a reload and needs no API change. The indicator respects `prefers-reduced-motion`.
- **The diff stays in the API and in the evidence.** Only the panel stops using it; `panel/src/diff.ts` and the client's `getDiff` are removed.

## Risks / Trade-offs

- [The stream format or cost field differs from what is expected] → task 1.1 captures a real stream first and it becomes the test fixture. If it has no cost, stop and ask the owner.
- [With a subscription token the reported cost is not a bill] → always labelled as an estimate.
- [Without the diff on screen, a person does not see that the executor rewrote its own tests] → accepted by the owner; `diff.patch` keeps it and the independent checker does not rely on those tests.
- [Many events cause many refreshes] → the panel store already coalesces refreshes.
