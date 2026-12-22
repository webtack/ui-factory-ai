## ADDED Requirements

### Requirement: Workspace holds only the component's material
The executor workspace SHALL contain only the component folder, the demo test stand and the files needed to build them, taken from the base commit.

#### Scenario: Change outside the component
- **WHEN** the executor changes a file of the demo stand or the build configuration
- **THEN** the change is not part of the attempt that is checked

#### Scenario: Workspace contents
- **WHEN** the executor of a `button` run starts
- **THEN** the workspace has `src/button/`, `demo/` and the build configuration, and no factory, panel, spec, documentation or evidence files
