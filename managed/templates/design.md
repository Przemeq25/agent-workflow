# <ID> — <title> · design (technical spec)

> Revision: R1 · Author: tech-lead · Date: YYYY-MM-DD
> Change: `<change folder>/` (proposal.md, change.json) · Requirements: FR-…, US-…
> Why: one sentence from the proposal: whose problem this solves and what changes for them.
> After approval exactly this file is delivered. A change of behaviour, contracts or data after approval needs the user's approval again; fixing stale documentation does not.
> Describe sections 3, 4 and 9 per subtask (STEP-01, STEP-02…) when the change has several subtasks.
> Write the content in the user language set by `business-rules`. Keep the numbered headings; a section that does not apply is one line `n/a: <reason>`. Keep it short: the implementer reads all of it. Budget: STANDARD at most 2,000 words, COMPLEX at most 3,500 (`wc -w`).

## 1. Approach

2–5 sentences: how we solve the task. Rejected alternatives, one sentence each.

## 2. Existing code we build on

Every row verified in the repository (search or read). No row means we do not assume it exists.

| File and symbol (no line numbers) | What it is | How we use it (pattern / call / extension) |
|---|---|---|
| | | |

Behaviour to keep (from the feature spec `openspec/specs/F-<nn>-*.md`, and the specs of features in its "Touches"):
only the rules this change could break, one line each with its source, so the implementer never opens a spec.
`n/a: new feature` or `n/a: no spec touched` otherwise.

- <rule> (F-07 spec, PROJ-12)

## 3. Files

| Path | NEW / CHANGE | Responsibility |
|---|---|---|
| | | |

Files outside this list: only trivial wiring (an import, registration in an index). Anything else is a blocker.

Documentation is listed here too, in the subtask that makes it true, so it ships in the same PR as the code:
the feature spec `openspec/specs/F-<nn>-<slug>.md` (current behaviour after this change: new rules added, changed ones
replaced, removed ones deleted; created from `.agents/templates/spec.md` when the feature has none), the feature line in
`context/foundation/prd.md`, the status in `roadmap.md` and the change's row in the group `README.md` (usually the last subtask), and
`.agents/skills/engineering-rules/references/<topic>.md` plus its row in the topic table when this change introduces
or changes a project-wide way of doing something (configuration, translations, auth, data access…).

## 4. Contracts

Sketch in the project language: validation schemas, domain types, use-case and repository signatures, API procedures (input, output, errors). Names are binding. Signatures and shapes only: no function bodies, no whole files.

```
// path/to/contract
```

## 5. Data

Schema changes: tables, columns (type, null, default), keys and cascades, indexes. Migration through the command in `workflow-rules`. Impact on existing data. "No database changes" is an answer too.

## 6. UI and flow

Entry file and composition, owner of state, saving, states: loading, empty, error, conflict, offline. User-facing texts in the user language. Accessibility. Figma frame per screen (link with node ID) or "no frame". Reference image per screen and width (`<change folder>/screens/<screen>-390.png`, `-1440.png`) with the compared region (e.g. `main`) and "visual check: yes", only for a new screen or a layout change; otherwise "visual check: no". Name the components (`ui-components.md`) and tokens (`ui-tokens.md`) each part uses; a new component only as a decision D… with a reason. "No UI" is an answer too.

## 7. Errors and edge cases

Start from the proposal's "Edge cases" table and add the technical cases (error mapping, retries, transactions,
timeouts). Every row names its test (a section 9 row) or `not tested: <reason>`; the approval checklist fails an
empty Test cell.

| Situation | Category | Domain / API error | Message / UI behaviour | Test |
|---|---|---|---|---|

## 8. Security and ownership

Where the owner comes from, which checks run on the server, what the client may not send.

## 9. Test plan

One row per AC (written `STEP-01 AC-1`) and per section 7 row (written `§7 <situation>`). Test types from
`testing-rules`. A row may name evidence instead of a test (`visual check`, `qa UI check`, `build`, `existing tests`) when `testing-rules` says the case needs no test. the approval checklist fails a design where an AC of `change.json` has no row here.

| Covers | Test file | Case (Given/When/Then in short) | Type |
|---|---|---|---|

## 10. Out of scope

What we do not touch (files, behaviour, refactors), even if tempting.

## 11. Decisions and risks

- D1: technical decision + reason
- R1: risk + how we limit it

## 12. Implementation guidance (from the project skills)

Only rules that concern the files in section 3, taken from the project's topic files
(`engineering-rules/references/<topic>.md`) and from technology skills. The implementer does not read whole skills
or topic files, only this.

| # | Rule (imperative) | Where in this task | Source |
|---|---|---|---|
| 1 | | | `.agents/skills/…/SKILL.md` |

Do / don't examples for non-obvious rules:

```
// do
// don't
```

## 13. Open questions

Empty before approval. Every question blocks approval.
