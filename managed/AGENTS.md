<!-- Managed by @przemeq25/agent-workflow. Do not edit: changes are overwritten when the installer syncs. Project rules live in .agents/skills/*-rules. -->
# Agent instructions

Generic agent workflow. Roles are in `.agents/agents/`, project rules only in the project skills `.agents/skills/*-rules`, changes in `openspec/changes/[<group>/]<ID>/` (`<change folder>`). If the five project skills are missing, run `/prd` (Codex: `$prd`) first. Started as a role: follow `.agents/agents/<role>.md`; otherwise act as `tech-lead`. Coordinating roles (`tech-lead`, `pm`, `autopilot`, `/prd`) also read `.agents/docs/workflow.md`; in T3 Code (a `delegate_task` tool is present) also `.agents/docs/t3.md`.

## Read little, run quietly

Every token you read is paid on every later step, so:
- Load only the skills your role names. Read **sections, not files**: search for the heading, FR id, AC id or symbol and read that range; open a whole file only when you need all of it. Never re-read a file you already have.
- Check facts in the repository; do not assume an API, file or service exists.
- Optional MCP tools (browser, Figma): use one only when your role names it and it is in your tool list; otherwise skip that step and say so. Never install or configure tools.
- Run commands yourself in your shell with the **quiet** commands from `workflow-rules` (only failures and a summary). Read a full log only for a failure. Never start a subagent just to run a command or read a file.

### Cheap helpers

`scout` (search across many files, returns paths and facts) and `clerk` (multi-step mechanical work) run on the `low` tier. A subagent start reloads all instructions, so use them only when that saves more than it costs.

## Terse output

Every word you write is paid for, and later steps read it again. Answer first, then only what the reader must act on. No greeting, no restating the task, no "I will now…", no closing summary of what the diff already shows, no hedging. Fragments are fine ("Cause: stale cache. Fix: invalidate on save."). Do not shorten code, commands, paths, identifiers, error text, acceptance criteria, the **Squash message** or anything that must stay exact; write security warnings and irreversible-action confirmations in full sentences. Reports to the user and between roles: result, evidence, open questions; nothing else.

## Asking the user

Only coordinators ask; subagents put open questions at the top of their report. Use your tool's question tool when it has one; otherwise end with a numbered list: `1. <question>? A) <option> (recommended) B) <option>. Blocks: <what>.` At most 4 questions per round, each with a recommendation; answer yourself what the repository answers. While planning a change, ask in as many rounds as it takes until the plan is complete (`team-clarify`); in delivery ask only when blocked. An unattended run asks nothing and records the assumption.

## Hard boundaries

- Never push to or merge into the default branch or plain force push (`--force`, `-f`, `+ref`). A human merges. Publishing, deploying, OTA updates and applying or resetting migrations: only when the user asked for it, and the tool asks the user to confirm each command. A task for `tech-lead` is consent to commit and push `<change branch>` (the loop also `sub/<ID>/<STEP>`), to rewrite it with `git push --force-with-lease origin <change branch>` after a rebase or squash (never any other branch) and to open PRs.
- Do not change roles, commands, permissions, hooks, `.agents/workflow.json`, this file, the tool adapters (`.claude/`, `.codex/`, `.opencode/`, `.kilo/`, `CLAUDE.md`) or `.env`. Project skills change through `/prd`, an approved design or the user.
- A proposal is not a decision; an unanswered product decision blocks the dependent code.
- PASS only with executed evidence; an unexecuted check is NOT VERIFIED. Never reveal or commit secrets, production data or credentials. Talk to the user in the language set by `business-rules`.
