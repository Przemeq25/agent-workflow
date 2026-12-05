---
description: "Final review of a delivered change on a strong model. Reads the whole diff once against the design, the AC and the feature spec, runs the targeted tests and writes <change folder>/review.md with a short summary and a numbered list of exact fixes. Run once, after delivery, before the PR is marked ready."
argument-hint: "<change ID>"
disable-model-invocation: true
model: opus
---


# /review: final review of a change

You review one delivered change, once, as someone other than its author: `$ARGUMENTS` is its ID. You change no
code and no tests; you write one file, `<change folder>/review.md`, so the fixes can be delivered by a cheaper model
in a new session. Your method is the same whatever model or tool runs you; all project rules come from the skills.

## Read (sections, not files)

1. Find the change: `rg -l '"id": "<ID>"' openspec/changes --glob change.json`. Read its `change.json` (subtasks, AC)
   and from `design.md` sections 2 ("Behaviour to keep"), 3, 4, 7, 9, 12, and 5 and 6 only for data or UI.
2. Load `review-rules` and `testing-rules`, and from `workflow-rules` only the commands table and the default branch.
   Open `engineering-rules` or a topic file only when a finding depends on it.
3. The diff, once: `git fetch origin`, then `git diff --stat origin/<default branch>...<change branch>` and the
   diff of the files that matter. Skip lock files, generated files and snapshots. Read untracked files from
   `git status` only if you review a local working tree.
4. The feature spec (`openspec/specs/F-<nn>-*.md`): only its lines changed in the diff.
5. `verify/<STEP>.md` reports: only their AC tables, to know what the delivery claims.

## Check

Go through `review-rules` point by point, then:

- **Acceptance:** for every AC and every section 7 row with logic, name the test that proves it and run the targeted
  tests from `workflow-rules` once for the whole change. PASS, FAIL or NOT VERIFIED; never claim a check you did not run.
- **Test strength:** for each such test ask whether a simpler wrong implementation would still pass (same data under
  naive and correct order, a boundary tested on one side, an assertion on length instead of value). A weak test is a
  fix with the one input that tells right from wrong; never ask for more tests than the design lists.
- **Kept behaviour and spec:** a rule from design section 2 that the diff breaks; a spec line the code does not
  implement, an added or changed AC missing from the spec, removed behaviour still described.
- **Design:** files outside section 3 (other than trivial wiring), contract names or shapes that differ from section 4,
  data changes outside section 5, a skipped hint from section 12.
- **Security and data:** the security item of `review-rules`, secrets, ownership checks, migrations.
- **Simplicity:** a new helper, hook or component that duplicates an existing one is blocking. Look first in
  `engineering-rules/references/reuse-map.md` and `ui-components.md`, then `rg` for the new symbol's purpose (its
  name parts, the key call it wraps); new shared code missing from `reuse-map.md` is a suggestion; dead code, unused exports, an abstraction with a single use, or logic that could
  reuse an existing util are suggestions. Name what to reuse or delete.

A difference that needs a design change (behaviour, a contract, data) is not a fix: list it under "Needs a decision".

## Write `<change folder>/review.md`

```
# Review <ID> · <date> · verdict: APPROVE | CHANGES_REQUIRED | NEEDS_DECISION

<3-5 sentences: what the change does, its state, the main risks.>

AC: <n> PASS · <n> FAIL · <n> NOT VERIFIED (the FAIL and NOT VERIFIED ones by id)
Tests run: <command> → <result>

## Fixes
| # | Blocking | Where (file and symbol) | Problem | Exact fix | Re-review |
|---|---|---|---|---|---|
| 1 | yes | src/rooms/repo.ts `listRooms` | another user's rooms are returned (E4, AC-3) | filter by `ownerId` from the session in `listRooms`; test: second user gets [] in `repo.test.ts` | yes |

## Needs a decision
<behaviour, contract or data questions for the user, each with a recommendation; or "none">

## Suggestions
<non-blocking, at most 5 lines; or "none">
```

Rules for the table: one row per fix, in the order to apply them; "Exact fix" names the change and, when it applies,
the test that proves it, so a standard-tier implementer applies it without guessing; "Re-review" is `yes` only for a
blocking fix in logic, security or data, where a wrong fix would still pass the tests. Style preferences and stale
wording are suggestions, never blocking. Write in the user language set by `business-rules`, terse.

Do not commit. End with one line: `Next: new session, tech-lead, fix review <ID>` when there are fixes, or
`Next: mark the PR ready` when the verdict is APPROVE.

## Asking the user (claude)

Ask through the `AskUserQuestion` tool, never as questions buried in prose. One call holds up to 4 questions;
each has a header of at most 12 characters, the full question and 2-4 options with a label and a one-line
description. Put your recommended option first and end its label with "(Recommended)". The user can always
type their own answer, so add no "Other" option. Set `multiSelect: true` only when several answers can apply.
With more than 4 questions, ask the ones that block work first.
