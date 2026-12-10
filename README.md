# agent-workflow

A tool-independent agent workflow for software projects:

```
/prd (context + project skills) ─► pm (change + subtasks + AC) ⇄ tech-lead (design) ─► user approves
   ─► tech-lead or the loop: implementer → code-reviewer → qa ─► PR <change branch> → main (a human merges)
```

Roles, skills and templates live in **`.agents/`** of your project and contain **no project rules**. Everything
specific to a project (language, market, stack, commands, tests, review) lives in five project skills:
`workflow-rules`, `business-rules`, `engineering-rules`, `review-rules`, `testing-rules`. You do not write them by
hand: the `/prd` command writes them while it creates the PRD.

Installing the package changes nothing in your project. `agent-workflow init` asks which tools get their own
adapter files (Claude Code, Codex, OpenCode; git-ignored) and which models the tiers use. Choose none and you
get only `.agents/` and `AGENTS.md`, which tools that read `AGENTS.md` natively use as they are.

## Design system for agents: `/prd design`

For a project with a UI, `/prd design` writes three topic files of `engineering-rules`: `ui-tokens.md` (colours by
purpose, type, spacing, radius, motion, taken from the theme in code), `ui-components.md` (which component for which
need, with file and export) and `ui-patterns.md` (states, texts, forms, accessibility, responsive; the user's rules
plus general ones). `tech-lead` names components and tokens in design section 6, the implementer uses only those,
and the reviewer blocks raw colours or sizes, a duplicate component and missing states. Agents read these files only
for changes that touch UI.

## Screens 1:1 from images, without Figma

Put reference PNGs in `openspec/changes/<ID>/screens/` (`<screen>-390.png`, `<screen>-1440.png`, exported at 1x) and
name them in design section 6 with "visual check: yes". The implementer looks at each image once, builds the screen,
then runs one screenshot test per width against the image (only the named region, threshold 2%) and opens the diff
only on failure, at most 2 rounds. Nothing runs without "visual check: yes" and the "Visual check" command in
`workflow-rules`; `qa` does not repeat a passing check.

## Planning: clarify until the plan is complete

`pm`, `tech-lead` (single task or feature) and `/prd` load `team-clarify` before writing a proposal: they walk twelve
decision branches (goal, users and permissions, flow, data, states and texts, edge cases, integrations, platforms,
technical choices, rollout, scope, done), answer from the repository what it answers, and ask the rest in rounds of
up to four questions with recommendations, as many rounds as it takes. Then they read the whole plan back in one
block for an explicit "ok". Answers become AC, edge cases, decisions and out of scope in the proposal.

## Stack packs, confirmations and the reuse map

`/prd` reads `.agents/templates/stacks/` (Next.js, React with Vite, React Native, Prisma, Node backend) for quiet
commands, topic files and review hints, and checks them against the repository. It also writes
`engineering-rules/references/reuse-map.md`: where shared helpers, hooks, components, API clients, validators and
types live, with their main exports. `tech-lead`, `implementer` and `/review` check it (then `rg`) before new shared
code is written, so existing code is reused instead of duplicated.

Critical commands are never blocked, but the user confirms each one: publishing (`npm publish`), production deploys
(`vercel --prod`), mobile publishing and OTA updates (`eas submit|update`), `docker push`, applying or resetting
migrations (`prisma migrate deploy|reset`, `prisma db push`). Agents run them only when asked. Add project-specific
ones with `guard.askCommands` (Claude Code) and `opencode.bashAsk` / `kilo.bashAsk` in `.agents/workflow.json`.

In OpenCode and Kilo, subagents (`implementer`, `qa`, `code-reviewer`, `scout`, `clerk`) may load only the project
rules (`*-rules`), the workflow skills (`team-*`) and names listed in `skillAccess.<role>` of `.agents/workflow.json`;
technology skills stay with `tech-lead`, whose design carries their extract. Each skill an agent may load is sent
with every model call, so this also saves tokens.

## Feature specs: the PRD is the map, specs are the current behaviour

The PRD keeps one line per feature (`F-07 Room photos · FR-21 · done · code: … · changes: …`), so every
coordinator can read it cheaply. How a feature behaves **now** lives in `openspec/specs/F-07-room-photos.md`
(`.agents/templates/spec.md`, about 60 lines): behaviour, decided edge cases, data and contracts, which other
features it touches, decisions. Changes are the steps; the spec is their merged result:

- the change that alters a feature updates its spec in its own PR (design section 3), and `code-reviewer` blocks a
  spec that does not match the code or misses an AC;
- `pm` and `tech-lead` read the spec before planning instead of digging through `archive/`, and `tech-lead` copies
  the rules the change could break into design section 2 ("Behaviour to keep"), so `implementer` and `qa` never
  open it;
- `/prd` writes specs for features that already exist in the code, and `/prd sync` repairs drifted ones.

## One final review: `/review <ID>`

Code is always written by `implementer` on the standard tier; `tech-lead` (strong tier) only plans and coordinates,
and implements only QUICK changes itself. During delivery `code-reviewer` runs only after a COMPLEX subtask that more
work builds on. The whole change then gets one review on a strong model in a fresh session: `/review <ID>` reads the
diff once against the design, the AC and the feature spec, runs the targeted tests and writes
`<change folder>/review.md`: a short summary and a numbered table of exact fixes (where, problem, fix, the test that
proves it, whether it needs a re-review). `tech-lead` "fix review <ID>" sends the table to `implementer` in one call,
re-reviews only the rows marked for it, and marks the draft PR ready. The unattended loop keeps its review per subtask,
because it merges subtasks without a human.

Designs have a length budget (STANDARD 2,000 words, COMPLEX 3,500): every later step reads them again.

## T3 Code (the agent-orchestrator fork): `tools/install-t3.mjs`

T3 Code runs an agent CLI and adds threads, worktrees, diffs, approvals on the phone and durable workflows; this
package adds the roles, rules, specs and review. The default is Kilo CLI, which T3 runs over ACP (Settings →
Providers → Kilo), so every model goes through Kilo Gateway; `--agent opencode` installs for OpenCode instead.
Install the workflow into each project you open in T3:

```
node tools/install-t3.mjs /path/to/project            # preview
node tools/install-t3.mjs /path/to/project --apply    # install or update (rerun after pulling this repo)
node tools/install-t3.mjs /path/to/project --apply --models high=kilo/anthropic/claude-opus-…,standard=…,low=…
```

It copies only what that agent uses (AGENTS.md, `.agents/`, `.kilo/` or `.opencode/`, `openspec/`; no Claude
files), overwrites managed files, creates project files only when missing, writes `t3.models` (models per tier),
a `t3.json` Setup action that installs dependencies in new worktrees, and `.agents/t3-guards.json`: the deny and
ask command rules from `.agents/workflow.json`.

With Kilo it also:

- writes each role's and command's model from `--models` into `.kilo/agents/` and `.kilo/commands/`;
- keeps `kilo.json`: `enabled_providers: ["kilo"]` (the model picker offers only Kilo Gateway models) and the same
  command rules for Kilo's built-in modes (`code`, `ask`, `debug`, …), keeping your other keys.

In T3 Code, pick `tech-lead` (or `pm`) in the thread's mode option: those are our roles, and Kilo starts the
subagents (implementer, qa, …) itself with their own models and permissions. Set these in the Kilo provider's
**Environment**: `KILO_API_KEY`, `KILO_TELEMETRY_LEVEL=off`, `KILO_DISABLE_SESSION_INGEST=1` (otherwise a
signed-in Kilo CLI copies every session, prompts and code included, to Kilo's cloud session history),
`KILO_DISABLE_SHARE=1` and `KILO_DISABLE_MODELS_FETCH=1`. With these, Kilo CLI talks only to the Kilo API and
gateway (verified with Kilo CLI 7.8.32 against a mock gateway).

Why the guard file: in Full access and Auto, T3 Code approves whatever the agent asks about, so an agent's "ask"
rule silently became "allow". The fork (branch `feat/agent-workflow-guards`) checks the project's
`t3-guards.json` first in every mode, for OpenCode sessions and for ACP agents such as Kilo: a push to the default
branch is refused and a publish, deploy or migration waits for your approval, also on the phone. T3 only sees the
commands the agent asks about, which is why the same rules are also in `kilo.json` and the role files.

### Better Code

[Better Code](https://github.com/whoyoux/better-code) is a T3 Code fork without analytics. It runs Kilo the same way
(ACP), adds the Kilo credit balance and usage, and reads project actions from `bettercode.json`. Install once:

```
npx -y --package=github:Przemeq25/agent-workflow agent-workflow install-better /path/to/project --apply \
  --models high=kilo/anthropic/claude-opus-…,standard=kilo/anthropic/claude-sonnet-…,low=…
```

This also adds the project action **Aktualizuj workflow** to `bettercode.json`: run it from the thread's actions
(or the command palette) to pull the latest workflow from GitHub and reinstall it, models per tier kept. Use the
**Supervised** permission mode for Kilo threads: Kilo asks only about the commands in our rules (everything else is
allowed in the role files), and Better Code's Full access and Auto would approve those questions by themselves.

## Prompt caching through a gateway (OpenCode, Kilo)

Claude caches a prompt only when the request carries a `cache_control` marker. OpenCode and Kilo do not add one for
an OpenAI-compatible provider (a gateway such as Kilo Gateway), so every model call pays the whole prompt again.
Add it per Claude model in `opencode.json` (verified with OpenCode 1.x and 2.x: the option is sent as the top-level
`cache_control` of the request, Anthropic's automatic caching):

```jsonc
"models": { "anthropic/claude-sonnet-...": { "options": { "cache_control": { "type": "ephemeral" } } } }
```

Whether the gateway forwards it is up to the gateway: check the cache hit rate with `tools/token-report.mjs`.

## Where the credits go: `tools/token-report.mjs`

Reads the local OpenCode (or Kilo CLI) database, read-only, and sums tokens and cost per role (agent) and per task
(a root session with its subagents), with the number of model calls, the peak context and the prompt-cache hit rate:

```
node tools/token-report.mjs --days 7 --dir /path/to/project   # --db <path> for another database, --json for raw data
```

Needs Node 22.13+. A low cache hit rate means every model call pays the whole prompt again: check that your gateway
and model support prompt caching before tuning anything else.

## Groups: one feature, several changes

When a feature is split into several changes (e.g. `quick-link`: API, assets, UI), `pm` gives them one `group` in
`change.json` and puts the folders under `openspec/changes/<group>/<ID>/` with a group `README.md` (goal, changes in order,
`dependsOn`, group-wide decisions). IDs, branches and commits still use only the ID. Finished groups move to
`openspec/changes/archive/` whole. The optional loop reads flat folders only, so do not combine it with groups.

## Review hardening

- The PR is reviewed with normal commits; rebase and squash into one commit happen once, after approval ("prepare for merge").
- `tech-lead.md` holds only modes and planning; delivery is in `.agents/docs/delivery.md`, design rules in `.agents/docs/design-rules.md`, each read only in the session that needs it.
- `change.json` points to `.agents/docs/change.schema.json` for editor validation.
- `[NEEDS CLARIFICATION: …]` markers in `proposal.md` block approval; the approval checklist has a requirement-quality point.
- `review-rules` has a security item; a weak test is fixed in place, never by adding tests.
- Optional MCP: `atlassian` for `pm` (read issues by key), `context7` for `tech-lead` (design only).

## Tracker keys in branches and commits

Set the **Tracker** line in `workflow-rules` (e.g. `Jira, key PROJ`). Every change ID then starts with the issue key
(`PROJ-123-rooms`), so the branch `PROJ-123-rooms` (no `task/` prefix), every commit subject (`feat(PROJ-123-rooms): …`) and the PR
title (`PROJ-123 …`) carry it and Jira links them. `pm` and `tech-lead` ask for a missing key and never invent one;
`tech-lead` checks all commit subjects before opening the PR.

## Optional MCP tools: browser and Figma

Used only when the tool is in the agent's tool list; otherwise the step is skipped and reported.

Which role may use which server is set in `.agents/workflow.json`; the adapters switch the server off for every
other role, so its tool descriptions do not reach agents that never use it:

```json
"mcp": { "chrome-devtools": ["qa"], "playwright": ["qa"], "figma": ["tech-lead", "qa"] }
```

Kilo and OpenCode get `"<server>_*": allow|deny` in the agent's `permission`; Claude Code gets `disallowedTools:
mcp__<server>` (read-only roles get the server in their `tools` list instead). The key must be the server name of the
tool's MCP config. Servers not listed are left as they are. Codex is not covered. `copy/` ships with the mapping above.

- **Browser** (Chrome DevTools MCP or Playwright MCP): `qa`, only for UI changes, once per subtask. It starts the app
  and signs in with the "Run the app" and "Test account" rows of `workflow-rules`, opens the changed screen at 390
  and 1440 px (text snapshots, a screenshot only for a visual comparison), reads console errors and failed requests,
  walks the states of design section 6 and compares with its Figma frame.
- **Figma:** `/prd design` reads the file's variables, styles and components into the `ui-*` topic files; `pm` names
  the frame of each screen in the proposal; `tech-lead` reads only those frames and writes layout, texts, states,
  components and tokens into design section 6; `qa` compares the result with the frame. The implementer never opens
  Figma: section 6 is its extract.

## Copy without npm

`copy/` holds the whole workflow ready to copy into a repository: `AGENTS.md`, `.agents/`, `spec/` and the tool
folders `.kilo/`, `.opencode/`, `.claude/`. It names no package, installer or script, so agents never look for a
command they do not have. Instructions in Polish: `copy/INSTRUKCJA.md`. Download it from GitHub (Code → Download ZIP,
then take the `copy/` folder) or `git clone` and copy it. Maintainers rebuild it with `npm run build:copy`; a test
fails when it is out of date.

To update a project later, run `node <path>/copy/aktualizuj.mjs` in its root (preview), then add `--apply`. It replaces
only managed files (roles, commands, docs, templates, hook, `team-*` skills, tool folders, `AGENTS.md`) that were not
edited locally, keeps your `model:` lines, never touches `workflow.json`, `*-rules` skills or `openspec/`, and records
hashes in `.agents/.installed.json`. `--force` overwrites locally edited files. Agents never run it.

## Install

```bash
npm i -D github:Przemeq25/agent-workflow#<tag or commit>   # installs only, generates nothing
npx agent-workflow init                                    # questions, see below
```

`init` creates `.agents/` (managed roles, commands, skills, guard, templates), `AGENTS.md`, `openspec/changes/` and
`.agents/workflow.json`, then asks:

1. **Tools** that get adapter files: `claude`, `codex`, `opencode`, several or none (default: none).
2. **Models** per chosen tool for the `high`, `standard` and `low` tiers (empty = the tool's default model;
   Claude suggests opus / sonnet / haiku).
3. **Main role** of a session (default `tech-lead`) and the **tool that runs the loop**.
4. **Save for the whole project** (`.agents/workflow.json`, committed) **or only for you**
   (`.agents/workflow.local.json`, git-ignored). Run `init` again any time to change your choice; adapters of
   tools you drop are removed.
5. Whether to add the `postinstall` hook that refreshes `.agents/` and your adapters after every `npm install`.

Without a terminal (CI) or with `--yes`, flags replace the questions and no flags means no tools:

```bash
npx agent-workflow init --yes --tools codex,claude \
  --models codex.high=gpt-5.5,codex.low=gpt-5.5-mini --runner codex --local
```

Once published to npm, `npm init agent-workflow` runs the same `init` (the package also ships the
`create-agent-workflow` bin). The postinstall hook does nothing before `init` and never fails an install:

```json
"postinstall": "node -e \"import('@przemeq25/agent-workflow/postinstall').catch(()=>{})\""
```

## Set up a project: `/prd`

After `init`, run **`/prd`** in your tool (Codex: **`$prd`**). One command, new or existing codebase:

1. **Product:** interview (new project) or exploration of the code with evidence (existing project), devil's
   advocate, optional market research, requirements with a dependency graph. Writes `context/foundation/prd.md`,
   `roadmap.md`, `prd-notes.md` and the `business-rules` skill.
2. **Technical:** reads manifests, configs, CI, written rules, code patterns and tests, asks only about what the
   repository does not settle, and writes `workflow-rules`, `engineering-rules` (with
   topic files `references/<topic>.md` such as configuration or translations), `testing-rules`, `review-rules` and `context/foundation/tech-notes.md` (reasons and
   history). It proposes well-known technology skills for the stack and installs them only after you agree.

Every skill and document is shown as a draft and written after you approve it. `/prd product`, `/prd tech` or
`/prd tech new test runner` run one part or an update; the command then works only on what changed. The skill
structure comes from `.agents/templates/skills/`; the skills are the single source of project rules for all roles.

| Tool | Where the command lives (generated, git-ignored) | Model |
|---|---|---|
| Claude Code | `.claude/commands/prd.md` | `models.claude.high` |
| OpenCode | `.opencode/commands/prd.md` | `models.opencode.high` |
| Kilo | `.kilo/commands/prd.md` | `models.kilo.high` |
| Codex | `.agents/skills/prd/` (explicit-only skill, `$prd`) | session model |
| others | point the tool at `.agents/commands/prd.md` | |

Projects set up before 0.4 with `context/foundation/tech-prd.md` and `context/engineering.md`: `/prd` (update mode) moves
their rules into the skills and asks before deleting the old files.

## Layout in a project

| Path | Committed | Owner |
|---|---|---|
| `AGENTS.md` | yes | package (managed) |
| `.agents/agents/*.md` | yes | package (managed); you may add project roles next to them |
| `.agents/commands/*.md` (`/prd`) | yes | package (managed) |
| `.agents/skills/team-*` | yes | package (managed) |
| `.agents/skills/*-rules` | yes | written by `/prd`, approved by you |
| other skills in `.agents/skills/` | yes | you |
| `.agents/hooks/guard.mjs`, `.agents/templates/`, `.agents/docs/` | yes | package (managed) |
| `.agents/workflow.json` | yes | you (project config) |
| `.agents/.managed.json` | yes | package (hashes of managed files) |
| `.agents/workflow.local.json` | no | each developer |
| `openspec/changes/<ID>/` (`change.json`, `proposal.md`, `design.md`, `verify/`), `openspec/BACKLOG.md` | yes | `pm`, `tech-lead`, the loop |
| `.claude/agents/`, `.claude/skills`, `.claude/settings.json`, `CLAUDE.md` | no | generated |
| `.codex/agents/*.toml`, `.opencode/agents/*.md`, `.kilo/agents/*.md` | no | generated |

Managed files are overwritten by `sync` only while you have not edited them. A local edit is kept and reported;
`sync --force` replaces it. `validate` (and `sync --check`) fail when a managed file is out of date.

## Choosing tools

Priority: `AGENT_WORKFLOW_TOOLS=claude,codex` > `.agents/workflow.local.json` > `.agents/workflow.json` > none.

```jsonc
// .agents/workflow.local.json (not committed), written by `init` when you save "only for you"
{ "tools": ["codex"], "models": { "codex": { "high": "gpt-5.5", "low": "gpt-5.5-mini" } } }
```

The local file may change tools, models and the loop runner. It cannot change the `guard` rules.

| Tool | Instructions | Skills | Roles | Enforcement |
|---|---|---|---|---|
| Claude Code | `CLAUDE.md` with `@AGENTS.md` (generated) | `.claude/skills` → symlink to `.agents/skills` (copy on Windows) | `.claude/agents/*.md` | guard hook per role + `settings.json` |
| Codex | `AGENTS.md` (native) | `.agents/skills` (native) | `.codex/agents/*.toml` | `sandbox_mode` (read-only roles) |
| OpenCode | `AGENTS.md` (native) | `.agents/skills` (native) | `.opencode/agents/*.md` | `permission` patterns per role |
| Kilo (CLI, VS Code, JetBrains) | `AGENTS.md` (native) | `.agents/skills` (native) | `.kilo/agents/*.md` | `permission` patterns per role; reads, `question` and `task` pre-allowed |

Role frontmatter is tool-neutral and mapped by the adapters:

```yaml
tier: high | standard | low | inherit   # → models.<tool>.<tier>; inherit = tool default ("strong" = old name of high)
access: full | no-commit | qa | read-only | prd | prd-tech
mode: primary | subagent | all
skills: [team-verification]             # preloaded where the tool supports it
```

## Precise planning

- One **edge-case checklist** (`.agents/docs/spec-format.md`: input, empty, limits, permissions, conflict, failure,
  states, texts, existing data). `pm` turns user-visible cases into AC and fills the "Edge cases" table of the
  proposal (every category: an AC or "n/a: reason"); `tech-lead` adds technical cases in design section 7.
- Design section 9 has a row for every AC (`STEP-01 AC-1`) and every section 7 row. The **approval checklist**
  (`.agents/docs/spec-format.md`, done by the role by hand after the user says "ok") fails a design where an AC has
  no test row, a section 7 row has no test (or `not tested: reason`), or the proposal's edge-case table has gaps.
- `code-reviewer` reviews the design before approval when a change has several subtasks, contracts or data.
- `qa` checks every AC and every section 7 row of its subtask, running only the targeted tests.
- Documentation the change makes true (feature line in the PRD, roadmap status, topic files in `engineering-rules`)
  is listed in design section 3 and ships in the same PR as the code.

## Sessions and tokens

Roles hand over through files, not chat history: start a new session after `/prd`, after approval, after a merge,
and during a long delivery once `openspec/changes/<ID>/progress.md` is updated.

Every subagent call reloads the rules and the code (about 100k tokens on a strong model), so delivery uses as few
calls as the change allows:

- **solo** (default: one subtask or only S subtasks, nothing COMPLEX, no migration): `tech-lead` plans and implements
  in its own session, then **one** `code-reviewer` pass for the whole change, which also checks every AC and edge case
  against a test and runs the targeted tests. No `implementer`, `qa` or `clerk`.
- **team** (M or COMPLEX subtasks, a migration, or on request): `implementer` builds a **batch** of subtasks in one
  call (default: all of them; a batch ends after a COMPLEX subtask), one review per batch, `qa` only for COMPLEX or UI.
  `tech-lead` does not read the code in team mode and commits each batch once with one `Subtask:` line per subtask.
- **Fewer, bigger subtasks:** a subtask is a delivery unit (S up to ~5 files, M up to ~15, 2–10 AC); split only for a
  migration or contract that must land first, a COMPLEX part, or a PR too big to review. Most changes have 1–3.
- Design review only for COMPLEX changes or migrations; design sections that do not apply are one line `n/a: reason`.
- **Commands run in the agent's own shell, quietly.** `workflow-rules` names quiet test commands (only failures and a
  summary): a green run costs ~20 tokens, a failure a few hundred. Starting a subagent just to run a command costs
  ~80k tokens, so `clerk` is only for multi-step mechanical work.
- **Test strength:** the reviewer asks for each logic test whether a simpler wrong implementation would still pass
  (locale order, one-sided boundaries, assertions on length) and blocks it with the one input that tells them apart.
- **Small always-loaded context:** `AGENTS.md` (loaded into every agent) is ~650 tokens; the flow, sessions, delegation
  and helper details live in `.agents/docs/workflow.md`, read only by coordinators. Each role names the few skills it
  loads (implementer: design sections for its subtasks + commands + `testing-rules`), and every role reads sections,
  not files (PRD by FR id, design by section, code by symbol). Same review, same model: ~19k fewer tokens per call.
- Documentation names files and symbols, never line numbers. A stale doc is fixed in the same commit; it is a review
  suggestion, not `SPEC_CONFLICT`, and needs no new approval.

Benchmark (2 small changes, same model, hidden acceptance tests): the old per-subtask chain used ~1.63M tokens in 15
calls; solo mode used ~0.44M in 4 calls with the same result (20/20 hidden tests) and no human interruptions.

## Questions to the user

Every generated role ends with a short "Asking the user" section for its tool, so questions arrive as a picker
instead of text:

| Tool | Question tool | Notes |
|---|---|---|
| Claude Code | `AskUserQuestion` | up to 4 questions, 2-4 options, recommended option first |
| OpenCode, Kilo | `question` | header, options with descriptions, `multiple` when needed; Kilo agents get `question: allow` |
| Codex | `request_user_input` | only in Plan mode unless `features.default_mode_request_user_input = true` |
| anything else | none | numbered list at the end of the message (rule in `AGENTS.md`) |

Before work that needs decisions, a role shows one **Decisions** block: the questions with recommendations, the
order of steps and what is blocked. Subagents cannot ask; they return questions in their report. The loop never
asks.

## Cheap helpers on the `low` tier

Two roles keep mechanical work off the strong models:

| Role | Access | Does |
|---|---|---|
| `scout` | read-only | searches and maps code, collects git facts, returns paths and short facts, never file contents |
| `clerk` | no commit/push | runs the commands it is given and reports pass or fail briefly, moves and renames files, archives finished changes |

Coordinating roles (`tech-lead`, `pm`, `autopilot`) and the `/prd` command hand them lookups and
command runs. They never get design, review, QA verdicts or delivery reports. Subagents usually cannot start
other subagents, so `implementer`, `qa` and `code-reviewer` do their own lookups.

The saving needs a cheap model in `models.<tool>.low`. `init` suggests `haiku` for Claude; for Codex and OpenCode
enter a small model, otherwise the tool's default model runs these roles.

## Project config `.agents/workflow.json`

```jsonc
{
  "tools": ["claude"],                                             // [] = only .agents/ and AGENTS.md
  "defaultAgent": "tech-lead",
  "models": { "claude": { "high": "opus", "standard": "sonnet", "low": "haiku" }, "codex": {}, "opencode": {} },
  "guard": {
    "defaultBranch": "main",
    "testFiles": "(\\.test\\.tsx?$|(^|/)tests/)",                // files qa may edit
    "forbiddenCommands": [["\\bvercel\\b", "a human deploys"]]      // regex, reason
  },
  "claude": { "permissions": { "deny": ["Bash(vercel *)"] } },
  "opencode": { "bashDeny": ["vercel*"] },
  "loop": { "runner": "claude", "verifyEnv": { "SKIP_ENV_VALIDATION": "1" } }
}
```

Projects created before 0.2.0 keep changes in `work/`; the loop still reads it and `validate` suggests
`git mv work spec`.

## Skills only: no scripts at work time

Roles and commands (`/prd`) never run `agent-workflow`. They work from the skills and documents: validation and
approval are the checklists in `.agents/docs/spec-format.md`, delivery state is read from git. The CLI is only
the installer (`init`, `sync`, run by a human) and, optionally, the unattended loop. A change approved by hand has no
fingerprint (`approvalHash`); `validate` warns about it, and the loop asks you to run `agent-workflow approve <ID>`
first.

### Starting `pm` in Kilo (desktop, VS Code, CLI)

`sync` writes the roles to `.kilo/agents/`; `pm` and `tech-lead` are primary agents. Reload the window (or restart
the CLI), then pick the agent in the agent selector of the chat (CLI: `/agents` or Tab) and write what you need, or run
`/prd` first. Models come from `models.kilo.<tier>` in `.agents/workflow.json` (names from `kilo models`).

## Commands

```bash
agent-workflow init [--yes --tools … --models … --runner … --default-agent … --local --no-postinstall]
agent-workflow sync [--tools …] [--force] [--check]
agent-workflow validate | render | status | approve <ID…> | publish
agent-workflow loop [--max N] [--change ID] [--retry ID/STEP] [--dry-run]
agent-workflow watch
```

The loop takes its setup and verification commands from `workflow-rules`
(`Default verification for a subtask:` and `Setup (install dependencies in a fresh worktree):`).
Environment variables `AGENT_LOOP_*` override them (`AGENT_LOOP_RUNNER`, `AGENT_LOOP_MODEL`,
`AGENT_LOOP_VERIFY`, `AGENT_LOOP_SETUP`, `AGENT_LOOP_CMD`, …). Platforms: GitHub (`gh`), Bitbucket Cloud
(API token) or plain branches.

Runners: `loop.runner`, else the first configured tool, else `claude` (tested). `codex` (`codex exec --full-auto`) and `opencode` (`opencode run --agent
autopilot`) are experimental. `loop.command` runs any CLI with `{prompt_file}`.

GitHub Actions step:

```yaml
- run: npm ci                       # postinstall generates the adapters
- run: npm install -g @anthropic-ai/claude-code
- run: npx agent-workflow loop --max 3
  env:
    GH_TOKEN: ${{ secrets.AGENT_LOOP_GH_TOKEN || github.token }}
    CLAUDE_CODE_OAUTH_TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
```

## Known limits

- Hard enforcement (blocked commands and paths per role) exists only in Claude Code, through the guard hook.
  Codex and OpenCode get their own sandbox or permission settings plus the same written rules. OpenCode and
  Kilo agents also deny pushes to `guard.defaultBranch`, `main` and `master` (as a separate argument, after
  `:` or `/`) and a bare `git push`; protected files are guarded only by the written rules there.
- Provider keys for OpenCode belong in the global `~/.config/opencode/opencode.json` as `{file:...}` or
  `{env:...}` references, never in the repository (example in `copy/INSTRUKCJA.md`).
- Codex does not always start a custom agent by name; roles then fall back to a generic subagent with the role
  file (see "Delegation" in `AGENTS.md`).
- With both Claude and OpenCode enabled, OpenCode sees the skills twice (`.claude/skills` and `.agents/skills`).
- Workflow documents (proposal, design) are validated by numbered sections, so they can be written in any
  language; the Polish headings of older documents are accepted.

## Development

```bash
npm test
```

Releases are git tags (`v0.1.1`); projects pin a tag or a commit in `package.json`. npm records GitHub dependencies as `git+ssh` in the lockfile, but fetches a public repository over HTTPS, so CI and deploys need no keys.
