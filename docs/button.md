# Button

`Button` (`src/button/Button.tsx`) is the accessible "Save" button, task UI-01. It is a thin wrapper over the native `<button>` element, so focus, `Enter`/`Space` activation and the disabled state come from the browser.

## Usage

```tsx
import { Button } from '../src/button/Button';

export function Example() {
  return <Button onClick={() => console.log('saved')}>Зберегти</Button>;
}
```

## Props

`Button` accepts every attribute of a native `<button>` (`onClick`, `disabled`, `aria-*`, `data-*`, `className`, ...). One default differs from the browser:

| Prop | Default | Meaning |
| --- | --- | --- |
| `type` | `"button"` | Does not submit a surrounding `<form>`. Pass `type="submit"` to opt in. |
| `disabled` | `false` | Native `disabled`: skipped by `Tab`, never calls `onClick`. |
| `className` | none | Appended after the built-in `ui-button` class. `ui-button--small` (14px), `ui-button--normal` (16px) and `ui-button--xl` (24px) set the size. |
| `style` | none | The custom properties `--ui-button-bg` and `--ui-button-fg` set the background and text colour of the enabled button (defaults navy `#1d3557` and white `#ffffff`). The disabled style is not affected. |

## Parameters

A factory order can set the button's **text**, **background colour**, **text colour** and **size** (see [checker.md](checker.md#parameters) for the palette and sizes, and [factory.md](factory.md#parameters) for how they travel in the requirement card). An omitted parameter takes its default: text "Зберегти", navy background, white text, size `normal`. The component's default look equals these defaults.

The demo page renders the ordered parameters. The build reads them from the environment variable `VITE_BUTTON_PARAMS`, a JSON object with concrete values; a missing key keeps its default:

```
VITE_BUTTON_PARAMS='{"text":"Pay","background":"#b00020","color":"#ffffff","size":"xl"}' npm run build
```

Nothing in the factory sets `VITE_BUTTON_PARAMS` during the check: the checker builds the page with a plain `npm run build` and compares the rendered styles with the ordered values. So the executor must put the ordered params into the page, for example by editing `DEFAULT_PARAMS` in `demo/params.ts`. The default `stub` executor does exactly that with the card params; an executor that ignores the order fails the `param-*` checks.

Both demo buttons show the ordered text and size; the ordered colours apply to the enabled button, the disabled one keeps its grey look.

## States

| State | Behaviour |
| --- | --- |
| Default | Navy primary style with white text at 16px, role `button`, accessible name is the label. |
| Keyboard focus | `:focus-visible` shows a 2px dark outline with a 2px offset. Mouse clicks do not show it. |
| Disabled | Grey style, not focusable, clicks and keys are ignored. |

## Keyboard behaviour

| Key | Result |
| --- | --- |
| `Tab` | Moves focus to the enabled button; a disabled button is skipped. |
| `Enter` | Activates the focused button once. |
| `Space` | Activates the focused button once. |

## Demo page contract

`npm run dev` serves the demo page at `/`; `npm run build` writes it to `dist/`. The independent acceptance checker drives this page in a real browser, so the `data-testid` values below are a public contract. Changing them requires a spec change. The button's checks live in `checker/components/button/` (component id `button`); see [checker.md](checker.md).

| `data-testid` | Element | Initial state |
| --- | --- | --- |
| `save-button` | Enabled button labelled with the ordered text (default "Зберегти") | Enabled |
| `save-counter` | Counts activations of `save-button` | `0` |
| `save-button-disabled` | Disabled button labelled with the ordered text (default "Зберегти") | Disabled |
| `disabled-counter` | Counts activations of `save-button-disabled` | `0` (must stay `0`) |

## Tests

`src/button/Button.test.tsx` holds the executor's own unit tests (Vitest, Testing Library, jsdom). They cover role and name, the default `type`, one handler call per click, the disabled state and no form submission. jsdom has no real focus order or key-to-click translation, so these tests do not prove keyboard behaviour; that is verified only by the independent browser checker.

```
npm test -- src/button
```
