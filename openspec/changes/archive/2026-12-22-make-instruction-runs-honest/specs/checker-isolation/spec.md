# Spec Delta

## ADDED Requirements

### Requirement: Executor receives the model token
The system SHALL give the `claude` executor the `CLAUDE_CODE_OAUTH_TOKEN` of the factory's environment or, when it has none, the one in the `env` section of the user's Claude Code settings. It SHALL NOT take any other value from those settings, and SHALL NOT fail to start a run when no token is found.

#### Scenario: Token in the environment
- **WHEN** the factory process has `CLAUDE_CODE_OAUTH_TOKEN`
- **THEN** the executor environment contains that value

#### Scenario: Token in user settings
- **GIVEN** the factory process has no token and the user settings have one among other `env` entries
- **WHEN** the executor environment is built
- **THEN** it contains the token and none of the other entries

#### Scenario: No token
- **WHEN** neither source has a token or the settings file cannot be parsed
- **THEN** the executor starts without one

### Requirement: Model token is not exposed
The system SHALL NOT write the token's value to the run record, the event log, the isolation record or any attempt file it generates, and SHALL ask Claude Code to remove credentials from the environment of the commands the executor runs. The documentation SHALL state that this removal is done by Claude Code and was not verified by this project.

#### Scenario: Evidence
- **WHEN** a run with a token ends
- **THEN** no file the factory generated in its run directory contains the token's value, and the isolation record names the variable only

#### Scenario: Commands of the executor
- **WHEN** the executor is started
- **THEN** its environment asks for credentials to be stripped from its subprocesses

### Requirement: Executor cannot run commands
The `claude` executor SHALL be given only tools that read, search and edit files, and SHALL NOT be given a shell, another code-running tool or any MCP server, including one configured by a file in the workspace.

#### Scenario: Tools of the executor
- **WHEN** the executor is started
- **THEN** its available tools are limited to reading, searching, editing and writing files, and no MCP server is loaded
