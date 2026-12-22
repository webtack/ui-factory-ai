# Proposal

## Why

The result screen shows the same instruction block in every status. After a person presses "Accept" it still asks them to compare the component "before accepting", so the screen does not show that the instruction was accepted. Statuses without an "Accept" button carry the same misleading advice. Also, the checks table always has a "Reason" column, which is empty when every check passed.

## What Changes

The instruction block on the result screen follows the run status:

| Status | Heading | Text under the instruction |
|---|---|---|
| `passed-awaiting-human` | "Instruction, verified by you" | unchanged |
| `accepted` | "Instruction, accepted by you" with a positive mark | "You accepted the component with this instruction. No automated check verified it." |
| `declined` | "Instruction, declined by you" | "You declined the component. No automated check verified this instruction." |
| any other | "Instruction" | "No automated check verified this instruction." |

The wording says "accepted", not "verified": only the decision is recorded, not whether the person compared the component with the instruction.

The checks table on the result screen has the "Reason" column only when at least one check has a reason.

## Capabilities

### New Capabilities

### Modified Capabilities
- `factory-panel`: "Instruction is verified by a human" depends on the run status; a new requirement states when the checks table shows reasons.

## Impact

`panel/src/ResultScreen.tsx`, `panel/src/styles.css`, panel tests (`panel/src/screens.test.tsx`, `panel/e2e/flow.spec.ts`) and `docs/panel.md`. No change to the controller, the API, the order and card screens, the checker reports, or recorded evidence.
