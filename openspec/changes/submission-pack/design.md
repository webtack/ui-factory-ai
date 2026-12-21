# Design

## Context

All product behaviour is specified in the earlier changes. This change assembles the submission. Course requirements live on the course site (assignment, checklist, starter pages) and must be re-read when this change is implemented, because wording may differ from the summaries in `docs/goal.md`.

## Goals / Non-Goals

**Goals:**
- A reviewer can understand the project, reproduce both runs and see the limits without asking questions.

**Non-Goals:**
- Claiming principles that are not implemented; adding features to fit the checklist.

## Decisions

- **Assessment structure:** one section per implemented mechanism (approval gate, independent checker, isolation with hash verification, attempt and time limits, evidence by SHA, human acceptance), each with a pointer to the file or evidence that shows it, and a separate section "not implemented / limits" (visual reference, independent reviewer role, container isolation, credential exposure of the executor CLI).
- **Single source of language:** project docs stay English; the video narration language is the owner's choice and does not affect the repository.
- **Reproduction check:** run the documented commands in a temporary clean clone before declaring the pack done.

## Risks / Trade-offs

- Course pages may change → fetch them again during implementation and quote nothing from memory.
- Overclaiming in the self-assessment → every claim must link to evidence or code.
