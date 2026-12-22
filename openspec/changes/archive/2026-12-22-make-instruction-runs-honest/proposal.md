# Proposal

## Why

An order with a free-text instruction can end as `passed-awaiting-human` although nothing was done. With the default stub executor the instruction is ignored, and with `--executor claude` the CLI cannot log in under the scrubbed environment ("Not logged in"), changes nothing, and the checker then passes the unchanged base component.

## What Changes

- The `claude` executor receives `CLAUDE_CODE_OAUTH_TOKEN`, read from the factory's environment or, when it is not there, from the `env` section of the user's Claude Code settings. No other setting is read, the value is never written to run evidence, and Claude Code is told to strip credentials from the commands the executor runs.
- **BREAKING**: the `claude` executor can only read, search and edit files. It has no shell or other code-running tool and loads no MCP servers, so it cannot run tests or a build itself; the checker does.
- A run whose card has an instruction and whose executor changed no file is handed to a human with the reason; the checker does not run and no further attempt starts.
- **BREAKING**: an instruction is refused while the configured executor cannot follow it (the default `stub`): at creation, at card edit and at start, in the API and the CLI.
- The panel shows which executor is active and whether an instruction can be ordered.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `checker-isolation`: the model token the executor receives and the tools it has.
- `factory-run-control`: refusal of an instruction without a capable executor, handoff when nothing changed, reporting of the active executor.
- `factory-panel`: the active executor on the order and the card, and the no-changes handoff message.

## Impact

- `factory/isolation/policy.ts`, `factory/controller.ts`, `factory/core/states.ts`, `factory/api.ts`, `factory/cli.ts`, `factory/executors/`.
- `panel/` (API client, Order screen, card, result screen) and its tests and end-to-end harness.
- `docs/factory.md`, `docs/panel.md`, `docs/isolation.md`, `factory-assessment.md`.
