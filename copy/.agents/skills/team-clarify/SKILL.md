---
name: team-clarify
description: Walk every decision branch of a planned change with the user, in rounds of questions, until nothing is open, then read the whole plan back for confirmation before writing the proposal or design. Use when planning a change or a feature (pm, tech-lead modes 2 and 5, /prd gaps), never in delivery or unattended runs.
---

# Clarify until the plan is complete

Goal: before any proposal, design or code, the user and you agree on the whole plan, from the first step to the
last, with no decision left to the implementer. Questions are cheap compared with a wrong design or a second change.

## How

1. **Answer from the repository first.** Read the code, the PRD, the feature spec and the project skills for every
   branch below. What the repository answers is not a question; state it as a fact with its source in the readback.
2. **Walk the branches** in this order. A branch is **closed** when it has an answer (from the user or the
   repository) or the user said "n/a" or "you decide" (then your recommendation becomes the decision).
3. **Ask in rounds** with the question tool (picker), at most 4 questions per round, each with 2–4 options, your
   recommendation first and marked, and one line on what it blocks. Ask the questions whose answers change the
   most first; a later question may become unnecessary. Keep going round after round until every branch is closed.
   Do not stop after one round, and do not ask what you already know.
4. **Follow answers down.** An answer that opens a new decision (a new role, a new state, an external system) adds
   that sub-branch to the walk.
5. **Read the plan back** (below) and ask for one explicit confirmation. A correction reopens only the branch it
   touches. Only after "ok" write `proposal.md` (and the design); the answers become AC, edge cases, decisions and
   out of scope there, so nothing is lost when the session ends.

## Decision branches

| # | Branch | Closed when you know |
|---|---|---|
| B1 | Goal and success | whose problem, what changes for them, how we see it worked (a number, a state, a message) |
| B2 | Users and permissions | which roles see or do what; signed out; another user's data; admin overrides |
| B3 | Main flow | every step from the entry point to the end, what the user sees at each step, where it starts (screen, route, API, job) |
| B4 | Data | what is stored, where, its lifetime, who owns it, existing data (migration, defaults, backfill), deletion |
| B5 | States and texts | loading, empty, error, success, offline; exact texts or who writes them; language and formats |
| B6 | Edge cases | E1–E9 of the edge-case checklist in `.agents/docs/spec-format.md`: each user-visible case answered |
| B7 | Integrations | external APIs, webhooks, queues, other repos or services; what happens when they fail or are slow |
| B8 | Platforms | web, mobile (iOS/Android, minimum app version, offline), backend; which of them this change touches |
| B9 | Technical choices | only choices with a real trade-off the user should own: a new library, a data model, sync vs async, a breaking contract |
| B10 | Rollout | feature flag, migration order, backwards compatibility of API and app versions, config per environment |
| B11 | Scope and order | out of scope, what ships first, how it splits into changes and subtasks |
| B12 | Done | how the user will check it (demo steps, test data, environment) |

Skip a branch that cannot apply (no UI: B5 is "n/a: no UI") and say so in the readback.

## Plan readback

One block the user can read in a minute, in the user language from `business-rules`:

```
Plan <ID>: <title>
Goal: <B1, one sentence>
Flow: 1. … 2. … 3. …                      (B3, user's view)
Who: <B2>   Data: <B4>   Platforms: <B8>
Edge cases: <the answered ones, one line each>
Decisions: <each with "you" or "repo: path">   (B9, B10)
Out of scope: …
Delivery: <changes and subtasks in order>
Done when: <B12>
Assumptions: <what nobody confirmed; empty is best>
```

## Rules

- Never guess a product decision. An unanswered branch is `[NEEDS CLARIFICATION: …]` in the proposal and blocks
  approval; never fill it with your recommendation silently.
- Technical details the repository decides (patterns, file layout, naming) are not questions; follow
  `engineering-rules`.
- Record the answers in the proposal (AC, edge cases, out of scope, decisions), not in a separate log, so later
  sessions read them once.
- An unattended run asks nothing: it records each open branch as an assumption and blocks if a product decision is
  missing.
