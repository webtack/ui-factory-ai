# Button

Component: button

The component is in `src/button/`. Only changes inside this folder are kept; a change to any other file is discarded before the check.
Describe the component in `src/button/README.md`: what it is, how to use it with an example, and its states.

Checks that will verify the result:
- build: The project builds with npm run build
- focus-reachable: Button can be reached with Tab
- focus-visible: Keyboard focus is visible
- activate-enter: Enter activates the button once
- activate-space: Space activates the button once
- disabled-inert: Disabled button ignores clicks and Tab
- no-form-submit: Button without explicit type does not submit a form
- a11y-scan: axe-core finds no serious or critical violations
