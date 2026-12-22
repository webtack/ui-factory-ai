# Proposal

## Why

The description of the requirement `Approved checker digest` in `checker-isolation` is 613 characters long and covers several behaviours, so `openspec validate --specs --strict` fails on it.

## What Changes

- `Approved checker digest` keeps its name and scenarios and states how the digest is chosen and enforced.
- A new requirement, `Checker digest source`, states how the digest source is recorded and what the documentation says about an `auto` digest.
- No behaviour changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `checker-isolation`: one requirement is split into two; the behaviour is the same.

## Impact

- Specs only: `openspec/specs/checker-isolation/spec.md`. No code, tests or `docs/` pages change.
