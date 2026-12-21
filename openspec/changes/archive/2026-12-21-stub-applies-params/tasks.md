## 1. Executor input carries params

- [x] 1.1 Add `params` (resolved text, CSS colours, size id) to `ExecutorInput` in `factory/executors/types.ts` with JSDoc and an `@example`.
- [x] 1.2 Add a helper that resolves effective params of a card to the demo shape, reusing `effectiveParams` and the component declaration from `factory/core/registry.ts`; JSDoc and `@example`.
- [x] 1.3 Build `params` in `factory/controller.ts` when calling `executor.run`; for a component without params pass an empty object.
- [x] 1.4 Tests (`npm test -- factory/core factory/controller`): palette ids resolve to the declared values, omitted params take defaults, an empty declaration gives `{}`. Verify that new public code has English comments/JSDoc.

## 2. Stub applies params

- [x] 2.1 In `factory/executors/stub.ts` rewrite the `DEFAULT_PARAMS` literal of `demo/params.ts` in the workspace from `input.params` (only when params are given and differ from the file), then run the script; return `spawnError` when the declaration is not found. JSDoc and `@example`.
- [x] 2.2 Unit tests (`npm test -- factory/executors`): params are written, no params leave the file untouched, a scripted stub can overwrite the result, a missing declaration gives `spawnError`.
- [x] 2.3 Controller test (`npm test -- factory/controller`): a stub run for a card with non-default params passes `param-text`, `param-background`, `param-color` and `param-size`; confirm the existing seeded-defect and stub tests still pass (`npm test -- scripts`).

## 3. Documentation

- [x] 3.1 Update `docs/factory.md` (the stub section): the stub applies the card params and leaves the workspace unchanged only for a card without params; add a run example with a non-default card.
- [x] 3.2 Update `docs/button.md` (the `VITE_BUTTON_PARAMS` section): state that nothing in the factory sets this variable during the check, so the executor must put ordered params into the page, and say what the stub does.
- [x] 3.3 Check that both pages describe only what exists now, and that the code of group 1 and 2 is commented.
