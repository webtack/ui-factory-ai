# Button

`Button` (`src/button/Button.tsx`) is the accessible "Save" button, task UI-01. It is a thin wrapper over the native `<button>` element, so focus, `Enter`/`Space` activation and the disabled state come from the browser.

## Usage

```tsx
import { Button } from '../src/button/Button';

export function Example() {
  return <Button onClick={() => console.log('saved')} />; // labelled "Зберегти"
}
```

## Props

`Button` accepts every attribute of a native `<button>` (`onClick`, `disabled`, `aria-*`, `data-*`, `className`, ...). One default differs from the browser:

| Prop | Default | Meaning |
| --- | --- | --- |
| `children` | `"Зберегти"` | The label; pass content to replace it. |
| `type` | `"button"` | Does not submit a surrounding `<form>`. Pass `type="submit"` to opt in. |
| `disabled` | `false` | Native `disabled`: skipped by `Tab`, never calls `onClick`. |
| `className` | none | Appended after the built-in `ui-button` class. |

## Changing the look

The component has one built-in look (navy background, white text, 16px) in `src/button/button.css`, and the label "Зберегти", which the component shows when it is given no content (the demo page gives none). A factory run has no parameters: a different label, colour or size is described in the order's free-text instruction (see [factory.md](factory.md)), the executor changes the code, and a person verifies the result.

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
| `save-button` | Enabled button, labelled "Зберегти" unless an instruction changed it | Enabled |
| `save-counter` | Counts activations of `save-button` | `0` |
| `save-button-disabled` | Disabled button, labelled "Зберегти" unless an instruction changed it | Disabled |
| `disabled-counter` | Counts activations of `save-button-disabled` | `0` (must stay `0`) |

## Tests

`src/button/Button.test.tsx` holds the executor's own unit tests (Vitest, Testing Library, jsdom). They cover role and name, the default `type`, one handler call per click, the disabled state and no form submission. jsdom has no real focus order or key-to-click translation, so these tests do not prove keyboard behaviour; that is verified only by the independent browser checker.

```
npm test -- src/button
```
