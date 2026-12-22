# Button

Component: button

Instruction:

Label the button "Pay"

The checks below apply whatever the instruction says.

Checks that will verify the result:
- build: The project builds with npm run build
- focus-reachable: Button can be reached with Tab
- focus-visible: Keyboard focus is visible
- activate-enter: Enter activates the button once
- activate-space: Space activates the button once
- disabled-inert: Disabled button ignores clicks and Tab
- no-form-submit: Button without explicit type does not submit a form
- a11y-scan: axe-core finds no serious or critical violations
