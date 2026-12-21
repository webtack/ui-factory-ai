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
| `className` | none | Appended after the built-in `ui-button` class. |

## States

| State | Behaviour |
| --- | --- |
| Default | Blue primary style, role `button`, accessible name is the label. |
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
| `save-button` | Enabled button labelled "Зберегти" | Enabled |
| `save-counter` | Counts activations of `save-button` | `0` |
| `save-button-disabled` | Disabled button labelled "Зберегти" | Disabled |
| `disabled-counter` | Counts activations of `save-button-disabled` | `0` (must stay `0`) |

## Tests

`src/button/Button.test.tsx` holds the executor's own unit tests (Vitest, Testing Library, jsdom). They cover role and name, the default `type`, one handler call per click, the disabled state and no form submission. jsdom has no real focus order or key-to-click translation, so these tests do not prove keyboard behaviour; that is verified only by the independent browser checker.

```
npm test -- src/button
```
