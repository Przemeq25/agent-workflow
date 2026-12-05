# F-<nn> <feature name> · spec (current behaviour)

> Feature line: `F-<nn>` in `context/foundation/prd.md` · Requirements: FR-…
> What the feature does **now**, after every merged change. Not a history: replace a line that is no longer true,
> never append a second version. At most about 60 lines; detail that only one change needs stays in its design.
> Every line is checkable in the code or by a test. Write in the user language set by `business-rules`.
> Last changed by: <change ID or /prd>

## Purpose

One or two sentences: whose problem the feature solves and what they can do with it.

## Behaviour

Current rules, one per line, each with its requirement or change: `- <rule> (FR-21, PROJ-12)`. A rule with logic
(limits, order, rounding, permissions, states) states the values, not "validates" or "handles".

## States and edge cases

Decided answers only, with the edge-case category: `- E4: another user's room returns 404, not 403 (PROJ-31)`.

## Data and contracts

Where the feature keeps its data and what it exposes: path plus symbol (no line numbers), table, API procedure,
event. Only what other features or later changes rely on.

## Touches

Other features this one reads, writes or must not break: `- F-03 Rooms: deleting a room deletes its photos`.

## Decisions

Feature-wide decisions with their reason and change: `- D: photos are stored per room, not per project, because … (PROJ-12)`.
