# Design

## Context

- `checker/lib/main.mjs` collects results and prints them once at the end; the controller logs `check-result` after the process exits.
- `factory/executors/claude-stream.ts` reads `tool_use` blocks and keeps only the action and path. The raw stream holds contents and is not served.
- The API serves evidence by a fixed list of file names.

## Goals / Non-Goals

**Goals:** live rows per step; readable code for each row without weakening checker independence.

**Non-Goals:** editing code in the panel; showing files the executor only read or searched; artificial delays to slow down fast checks; re-recording `evidence/`.

## Decisions

1. **Progress lines on the checker's stdout.** `main.mjs` prints `@@check <json>` (`id`, `status`: `running` or the result, `reason`) as it goes. The controller reads stdout line by line, appends every line to `checker.log` and turns progress lines into `check-started` / `check-result` events. Alternative: polling a partial `report.json`; rejected, it adds a second report format to read. The target's build output is captured by the checker and not forwarded, so the target cannot forge lines.
2. **The report wins.** After the checker exits, the controller appends `check-result` again for every check whose final status or reason differs from what was streamed (an environment error turns earlier results into `not-run`). The verdict still comes from the exit code and `report.json` only.
3. **Requested edits in their own file.** The stream reader passes the edit content to the controller, which appends it to `attempts/<n>/edits.jsonl` and puts only an `edit` number into the activity event. Alternative: the API parses `executor.stream.jsonl`; rejected, it would couple the API to the CLI format and expose a file with read contents. Content is capped at 200 KB per step and marked when cut. A path outside the workspace records nothing. The demo export already copies and scrubs the whole run directory.
4. **Code is read from the run's base commit** with `git show <baseSha>:<path>`, for checker files and executor adapters. The pinned checker snapshot is verified against the run digest at start, so the content equals what ran, and it also works for the demo record. The path is chosen by the server from the check id or executor name; the request never names a path. Alternative: read the snapshot directory; rejected, the demo record on a fresh clone has none.
5. **Block location by source shape.** A check's block runs from the `{` line above its `id:` to the closing brace at the same indentation; `build` is the `runBuild` function. If it is not found, the whole file is returned without a highlighted range.
6. **The whole file is shown, scrolled to the block**, so helpers it calls stay visible.
7. **Shiki for highlighting**, loaded only when the drawer first opens, with its JavaScript regex engine so the content security policy needs no WebAssembly permission. Check its current API before use.
8. **A drawer, not a modal**, so the table keeps updating beside it.

## Risks / Trade-offs

- [The requested edit may be refused or later discarded] → the drawer says it is what the executor asked to write and that the attempt's diff shows what was kept.
- [Base commit missing in a shallow clone] → the drawer states that the code is not available.
- [Check source format changes] → range is optional; a test covers every current check id.
- [Highlighter adds bundle size] → lazy-loaded with only TypeScript, JavaScript, CSS, JSON and Markdown grammars.
