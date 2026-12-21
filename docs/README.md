# UI Component Factory

A crash-course project about "software factories": a controlled pipeline that creates a UI component and independently proves that it can be accepted. *A good-looking component is not yet a correct one.*

The first component is an accessible **Save button**. The agent saying "done" does not mean the result is accepted: acceptance is decided by independent checks and, finally, by a human.

## Documents

- [goal.md](goal.md): the original goal of the assignment (Ukrainian, a seed input).
- [project-card.md](project-card.md): the project card (Ukrainian, a seed input).
- [button.md](button.md): the Save button: props, states, keyboard behaviour, demo page contract.

## Setup

Requires Node.js 22.12 or newer.

```
npm install
```

## Everyday use

| Command | What it does |
| --- | --- |
| `npm run dev` | Serves the demo page with live reload (default `http://localhost:5173/`). |
| `npm run build` | Builds the demo page into `dist/`. |
| `npm run typecheck` | Type-checks the project with `tsc --noEmit`. |
| `npm test` | Runs all unit tests once. |
| `npm test -- src/button` | Runs only the button tests. |

## Project layout

- `src/button/`: the `Button` component, its CSS and its unit tests.
- `demo/`: the demo page (`index.html`, `main.tsx`) that exercises the button.
- `docs/`: this documentation.
