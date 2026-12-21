# Proposal

## Why

The point of the assignment is to prove that the factory refuses a good-looking but broken result and accepts a correct one under the same unchanged rules. Task card UI-01 sections 5 and 7 define the control defect: an element that looks like a button and responds to the mouse but cannot be focused with `Tab`. This change produces the two recorded runs that demonstrate it.

## What Changes

- Add a defective variant of the button (a `div` with a click handler, no keyboard support) as a controlled defect in a test copy, committed on its own branch with a recorded SHA.
- Add a demo script that performs run 1 on the defective SHA and run 2 on the corrected SHA, both with the same checker snapshot.
- Export an evidence bundle for both runs under `evidence/`: SHAs, commands, reports, isolation records, manifest hashes.
- Make the demo reproducible from a clean clone with documented commands.

## Capabilities

### New Capabilities
- `controlled-defect-demo`: the repeatable scenario that shows rejection of the defect for the right reason and acceptance of the fix by the identical checker.

### Modified Capabilities

## Impact

- New branch fixtures and `scripts/demo/`; new directory `evidence/` (committed on purpose).
- New docs: `docs/demo.md`.
- Depends on `button-component`, `acceptance-checker`, `checker-isolation`, `factory-controller`.
- Does not add behaviour to the factory itself.
