# Proposal

## Why

The factory needs one concrete product to build and verify: task UI-01, an accessible "Save" button (see `docs/project-card.md`). Nothing exists in the repository yet, so this change creates the project scaffold, the reference button, its demo page and its own tests. The demo page also defines the DOM contract that the independent acceptance checker (change `acceptance-checker`) tests against.

## What Changes

- Scaffold a React + TypeScript project (Vite for the demo page, Vitest + Testing Library for the executor's own tests).
- Add a `Button` component built on the native `<button>` element: accessible name, keyboard focus and activation, visible focus indicator, native `disabled`, safe default `type`.
- Add a demo page with a click counter that exercises the enabled and the disabled button.
- Add the executor's own unit tests (these are not the independent acceptance tests).
- Create `docs/README.md` (project entry point) and `docs/button.md`.

## Capabilities

### New Capabilities
- `accessible-button`: observable behaviour of the button (semantics, keyboard, focus, disabled state, form safety) and the demo page contract the checker relies on.

### Modified Capabilities

## Impact

- New code: `src/button/`, `demo/`, project config (`package.json`, `tsconfig.json`, `vite.config.ts`).
- New docs: `docs/README.md`, `docs/button.md`.
- New dependencies: react, react-dom, typescript, vite, vitest, @testing-library/react, jsdom.
- Out of scope: other components, a design system, Storybook, deployment.
