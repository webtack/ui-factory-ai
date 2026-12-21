# Tasks

## 1. Project scaffold

- [ ] 1.1 Create `package.json`, `tsconfig.json`, `vite.config.ts` with scripts `dev`, `build`, `typecheck`, `test`; verify `npm install && npm run typecheck` succeeds on an empty source tree.
- [ ] 1.2 Create `demo/index.html` and a placeholder entry; verify `npm run build` produces `dist/index.html`.

## 2. Button component

- [ ] 2.1 Implement `src/button/Button.tsx` on the native `<button>` with default `type="button"`, forwarding native props, with JSDoc (including an `@example`); verify `npm run typecheck` passes and the file is commented in English.
- [ ] 2.2 Add `:focus-visible` styling and a disabled style in `src/button/button.css`; verify by inspecting the demo in a browser that Tab shows an outline.
- [ ] 2.3 Add `src/button/Button.test.tsx` covering role/name, `disabled` blocks the handler, default `type`, and handler called once per click; verify `npm test -- src/button` passes.
- [ ] 2.4 Write `docs/button.md` (props, states, keyboard behaviour, usage example) and verify the example snippet compiles when pasted into the demo.

## 3. Demo page and entry docs

- [ ] 3.1 Implement the demo page satisfying the "Demo page contract" requirement (counters, `data-testid` values, disabled button); verify manually: Tab, Enter, Space change `save-counter` 0 to 1 to 2, and clicking the disabled button leaves `disabled-counter` at 0.
- [ ] 3.2 Add the contract table to `docs/button.md` and create `docs/README.md` (overview, link to `goal.md`, `project-card.md`, `button.md`, how to run `npm run dev`/`build`/`test`); verify every command in the docs runs as written.
- [ ] 3.3 Run `npm run typecheck`, `npm test`, `npm run build` together and verify all exit 0.
