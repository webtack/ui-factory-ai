# Spec Delta

## ADDED Requirements

### Requirement: Components declare their source file
Each supported component SHALL declare in the checker the repository path of its source file, and the components listing SHALL return it.

#### Scenario: Button source
- **WHEN** a client requests the components
- **THEN** the `button` entry carries the path `src/button/Button.tsx`

#### Scenario: Missing source
- **WHEN** a component's declaration has no source path
- **THEN** it is not listed as supported and the reason names the missing field
