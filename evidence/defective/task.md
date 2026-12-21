# Button

Component: button

Parameters (the page must render exactly these):
- Text: "Зберегти"
- Background colour: navy (#1d3557)
- Text colour: white (#ffffff)
- Size: normal (font size 16px)

Checks that will verify the result:
- build: The project builds with npm run build
- focus-reachable: Button can be reached with Tab
- focus-visible: Keyboard focus is visible
- activate-enter: Enter activates the button once
- activate-space: Space activates the button once
- disabled-inert: Disabled button ignores clicks and Tab
- no-form-submit: Button without explicit type does not submit a form
- param-text: The accessible name equals the ordered text
- param-background: The computed background colour equals the ordered one
- param-color: The computed text colour equals the ordered one
- param-size: The computed font size equals the ordered size
- param-contrast: The rendered colour pair has a contrast ratio of at least 4.5:1
- a11y-scan: axe-core finds no serious or critical violations
