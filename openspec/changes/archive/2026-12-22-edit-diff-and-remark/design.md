# Design

## Context

`claude-stream.ts` reads `tool_use` blocks only. The controller writes each requested edit to `attempts/<n>/edits.jsonl`, and the API returns that record as it is. In the output of Claude Code the remark arrives as a `text` or `thinking` block, usually in an `assistant` line of its own, before the lines with the tool calls. In the latest real run one `thinking` block preceded four `Edit` calls and one `Write`, and an empty `thinking` block preceded it.

## Goals / Non-Goals

**Goals:** show the change at a glance and, when known, what the executor said about it.

**Non-Goals:** showing the conversation, the final answer or the prompt; showing the remark in the event log or the tables; translating the remark; file line numbers for a diff; filling in remarks for earlier runs.

## Decisions

- **Which text is the remark:** the latest non-blank `text` or `thinking` block before the edit call, within the same attempt. It stays current until the executor writes another one, so edits made in one go share it. `thinking` counts because that is where the remark was in the observed run. Alternative: attach it to the first edit only; rejected, the drawer of the other edits would look as if nothing had been said.
- **Where it is kept:** in the edit record (`remark`, `remarkCut`), not in the event. The event log is specified to hold no agent messages. Records without the fields stay readable.
- **Size:** the remark has its own limit of 4 KB, cut at a character boundary, so it never takes room from the edit content.
- **Diff:** computed in the panel by line with the `diff` package, from the stored `old` and `new`. Alternative: a hand-written line comparison; rejected, it is more code to test for content of up to 200 KB. The record keeps the two texts, so no stored format depends on the diff.
- **Highlighting:** `old` and `new` are highlighted separately with the existing highlighter and each diff line takes the tokens of its side. Highlighting the merged diff would feed the grammar mixed code.
- **No line numbers:** the texts are fragments, so numbers would not be file positions.
- **Marks:** `-` and `+` are text in the line, so the change does not depend on color.

## Risks / Trade-offs

- [The remark is about an earlier step, because reads followed it] → it is labelled as what the executor said, not as a description of this edit.
- [The remark is in another language or is wrong] → shown as written; the notice and the attempt's diff remain the facts.
- [The remark quotes file contents] → it is stored only in `edits.jsonl`, which already holds file contents, and is rendered as text.
- [The CLI changes its output format] → unknown blocks are ignored and the drawer shows no remark.
