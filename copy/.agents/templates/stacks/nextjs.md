# Stack pack: Next.js (App Router or Pages)

Read by `/prd` phase B only. Proposals, not rules: check every command and flag against the versions in the
manifest and the scripts the project already has, and write only what the user approves.
Commands are shown bare: write them in `workflow-rules` through the project's package manager (its exec or a script).

## Detect
`next` in dependencies; `next.config.*`; `app/` or `src/app/` (App Router) or `pages/` (Pages Router).

## Quiet commands (workflow-rules)
- Types: `tsc --noEmit --pretty false` (or the project's `typecheck` script).
- Lint: the project's ESLint or Biome script with errors only (`eslint . --quiet`, `biome check --diagnostic-level=error`).
  Recent Next versions dropped `next lint`; use the linter directly.
- Unit tests: Vitest `vitest run --reporter=dot --silent` or Jest `jest --silent` (targeted: pass the test file).
- Default verification for a subtask: types + lint + targeted tests. `next build` is slow: put it in the pre-PR
  check only, not after every subtask.
- Visual check: Playwright (see `/prd`, Visual check row).

## Topic files to propose (engineering-rules/references)
- `routing-and-data.md`: Server vs Client Components, where data is fetched, Server Actions or route handlers,
  caching and revalidation as the project does it (reference file and symbol).
- `env-and-config.md`: how env vars are validated (e.g. a schema module), public vs server-only variables.
- `auth.md`: session access in server code, middleware, protected routes.
- `forms.md`, `errors-and-logging.md`, `i18n.md` when the project has them.

## Review and testing hints
- A Client Component that imports server-only code or secrets is blocking.
- Data access in a component instead of the project's data layer is blocking when `engineering-rules` names one.
- Test logic in the module that owns it; no tests for page markup.

## Confirmation before critical commands (workflow.json)
Built in for every project: `vercel --prod`, `npm publish` ask the user first. Add only the project's other deploy
commands as confirmation entries (`guard.askCommands`, `opencode.bashAsk`).

## Official skills worth considering
Vercel (`vercel-labs/agent-skills`): React best practices, web design guidelines. Large: allow them only for
`tech-lead` (design section 12 carries the extract) and record their size in the routing table.
