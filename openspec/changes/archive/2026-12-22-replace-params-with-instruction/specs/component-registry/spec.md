# Spec Delta

## MODIFIED Requirements

### Requirement: Components listing
The local API SHALL provide the supported components with their ids, labels and checks (the id and title of every check the checker runs for that component) without requiring a clean working tree.

#### Scenario: Listing
- **WHEN** a client requests the components
- **THEN** the response lists each supported component's id, label and checks, with no parameter declaration

#### Scenario: Checks come from the checker
- **WHEN** a check is added to the checker's `button` folder and committed
- **THEN** the next listing includes it without any other file being edited

## REMOVED Requirements

### Requirement: Components declare parameters
**Reason**: The order is a free-text instruction.
**Migration**: None; `component.json` keeps id, label and source.

### Requirement: Parameters have defaults
**Reason**: There are no parameters.
**Migration**: The default look is the component's own style.

### Requirement: Parameter options live in the checker
**Reason**: There are no palettes or sizes to offer or verify.
**Migration**: None.

### Requirement: Card params are validated
**Reason**: Cards carry no params.
**Migration**: A card with `params` is rejected as an unknown field.
