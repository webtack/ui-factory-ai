# Design

## Context

- `generatePolicy` passes only `PATH`, `LANG`, `LC_*` and `TMPDIR`; the adapter adds `--setting-sources project`, so `env` in the user's `~/.claude/settings.json`, where the owner's `CLAUDE_CODE_OAUTH_TOKEN` is, is not read.
- Checked with `claude auth status` and the adapter's flags (2026-12-22, CLI 2.1.355): logged out as the factory runs it. A run with the token passed in was not tried.
- `executorEnvAllow` exists in the configuration schema, but the CLI offers no way to set it.

## Goals / Non-Goals

**Goals:** the `claude` executor can log in; an order that was not carried out is never shown as passed.

**Non-Goals:** verifying that a change actually matches the instruction (a human does); a CLI option for extra environment variables; a Keychain login (`HOME`/`USER` stay out of the executor environment); `apiKeyHelper` or API keys; a separate OS user or container.

## Decisions

- **Read one key, not the settings.** The environment wins; otherwise only `env.CLAUDE_CODE_OAUTH_TOKEN` of `settings.json` (in `CLAUDE_CONFIG_DIR`, default `~/.claude`). Alternative: dropping `--setting-sources project` would let the user's personal settings, hooks and plugins change the executor's behaviour. The lookup is for the `claude` executor only.
- **`CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1`.** Documented at https://code.claude.com/docs/en/env-vars: the CLI keeps the credential, its subprocesses do not get it.
- **No command execution.** `--tools Read,Edit,Write,Glob,Grep` and `--strict-mcp-config`, with `--permission-mode acceptEdits` and `--permission-prompts none` (as in the reference adapter the owner pointed to). The token cannot be read by a command the model starts. The scrub variable stays because project settings in the workspace can declare hooks. Alternative: keep Bash and rely on scrubbing alone. The existing sandbox and deny rules stay. `--restricted` is not used: it is not needed for the tool list, and the settings are already limited by `--setting-sources project`.
- **Capability is a property of the executor setup.** The controller exposes `{ name, followsInstructions }`: `claude` true, `stub` false, overridable through the dependencies that already inject executors (tests, end-to-end harness). Alternative: testing `config.executor === 'claude'` in each place breaks injected executors.
- **Refuse at create, edit and start.** Start is the authoritative check (stored runs outlive a restart); the earlier two give immediate feedback.
- **Nothing changed means `handed-to-human`.** A new event `no-changes` (`executing` -> `handed-to-human`) with the reason in the run note. The comparison is between the attempt commit and the base commit, excluding `checker/`, and happens after the isolation verification, so an isolation violation still wins. The attempt is committed and its log and diff kept; it has no checker report. Alternatives: a new status (more surface for the same meaning); `environment-error` (its meaning is "the checker could not run"); counting a failed attempt and retrying (spends budget repeating, for example, a missing login).
- **`GET /executor`** reports the setup; `GET /components` stays about components.

## Risks / Trade-offs

- [The executor cannot run its own tests or build, so more attempts may be rejected] -> the failed checks are fed back; the attempt limit and budget are unchanged.
- [`acceptEdits` behaves differently from the generated allow rules] -> observed in the real run (CLI 2.1.355): with `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` set the CLI forces the mode to `default`, and edits are permitted by the generated allow rules. The flag is kept. A write outside the workspace was not attempted, so its refusal is still unconfirmed.
- [Any changed file counts, even an unrelated one] -> the human still compares the result with the instruction; the result screen lists the changed files.
- [An instruction already satisfied by the base component is handed to a human] -> the reason says nothing was changed.
- [The token is now inside the executor process] -> only its name is recorded; subprocess scrubbing; no command-running tool. The executor log holds whatever the CLI prints, which the factory does not filter.
- [Someone who logs in through the Keychain only still cannot use `claude`] -> the run ends visibly; `docs/factory.md` says to create a token with `claude setup-token`.
