# Design

## Context

Greenfield repository: only docs and OpenSpec scaffolding exist. See proposal.md for motivation. The checker (change `acceptance-checker`) will build and serve this project's demo and drive it in a real browser, so the demo page is a public interface and its `data-testid` contract must stay stable.

## Goals / Non-Goals

**Goals:**
- A minimal, correct reference button that passes all UI-01 criteria.
- A project layout the factory can build with plain `npm run build`, `npm test`, `npm run typecheck`.

**Non-Goals:**
- Storybook, theming, variants beyond one primary style, other components.
- Visual reference screenshots (visual comparison is reported as "not run").

## Decisions

- **Native `<button>`** (not `role="button"` on a `div`): gives focus, Enter/Space activation and `disabled` for free. Alternative (custom ARIA button) rejected: it is exactly the defect the factory must catch.
- **`type="button"` by default**, overridable via props: avoids accidental form submission.
- **Focus style through `:focus-visible`** with a 2px outline and offset: visible for keyboard, not noisy for mouse.
- **Demo built with Vite** into `dist/`, a static output the checker can serve: no server code needed.
- **Own tests with Vitest + Testing Library (jsdom)**: fast, written by the executor, explicitly not the acceptance authority.
- **Layout:** `src/button/Button.tsx`, `src/button/Button.test.tsx`, `demo/index.html`, `demo/main.tsx`. The checker dir `checker/` is added by another change and is excluded from executor workspaces.

## Risks / Trade-offs

- jsdom does not implement real focus order or key-to-click translation → own tests stay shallow; real keyboard behaviour is verified only by the Playwright checker.
- The demo contract couples checker and demo → documented in `docs/button.md` and in the spec; changing it requires a spec change.
