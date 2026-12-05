# Stack pack: Prisma

Read by `/prd` phase B only. Proposals, not rules: check every command and flag against the Prisma version in the
manifest and the scripts the project already has, and write only what the user approves.
Commands are shown bare: write them in `workflow-rules` through the project's package manager (its exec or a script).

## Detect
`prisma` and `@prisma/client` in dependencies; `prisma/schema.prisma` (or a `prisma/schema/` folder);
`prisma/migrations/`.

## Quiet commands (workflow-rules)
- Schema check: `prisma validate`.
- Client after a schema change: `prisma generate`.
- New migration (generated, not applied to any shared database): `prisma migrate dev --create-only --name <name>`
  against the local or test database from `testing-rules`. The migration-generation command in `workflow-rules`
  is this one.
- Tests: an isolated test database (a separate `DATABASE_URL`, a container or a schema per run) that tests may reset.

## Topic files to propose (engineering-rules/references)
- `data-access.md`: where Prisma Client is created (one instance), the repository or service layer that owns
  queries, transactions (`$transaction`), selecting only needed fields, pagination.
- `migrations.md`: naming, one migration per change, data migrations, how existing rows get defaults, who applies
  migrations to which environment (a human or CI, never an agent).

## Review and testing hints
- An N+1 query in a loop, a missing `select`/`include` limit, or reading another owner's rows without a
  `where` on the owner is blocking.
- A migration that drops or renames a column with data needs a decision in design section 5.

## Guard and permissions (workflow.json)
`prisma migrate deploy`, `prisma migrate reset`, `prisma db push`, `--accept-data-loss` in
`guard.forbiddenCommands` and `opencode.bashDeny`. Allow `migrate reset` only against the isolated test database,
through the project's own test script.
