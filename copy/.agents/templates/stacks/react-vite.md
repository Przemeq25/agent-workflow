# Stack pack: React with Vite (SPA)

Read by `/prd` phase B only. Proposals, not rules: check every command and flag against the versions in the
manifest and the scripts the project already has, and write only what the user approves.
Commands are shown bare: write them in `workflow-rules` through the project's package manager (its exec or a script).

## Detect
`react` and `vite` in dependencies; `vite.config.*`; `index.html` at the root; no `next`.

## Quiet commands (workflow-rules)
- Types: `tsc --noEmit --pretty false` (or `tsc -b` when the project uses project references).
- Lint: errors only (`eslint . --quiet` or `biome check --diagnostic-level=error`).
- Unit and component tests: `vitest run --reporter=dot --silent` (targeted: pass the file); React Testing Library.
- Default verification: types + lint + targeted tests; `vite build` only before the PR.
- Visual check and flows: Playwright against `vite preview` or the dev server ("Run the app" row).

## Topic files to propose (engineering-rules/references)
- `routing.md` (the router in use and how routes, loaders and guards are declared).
- `server-state.md` (TanStack Query or the project's data layer: keys, invalidation, error handling).
- `client-state.md` (store or context, what never goes into it).
- `env-and-config.md` (`import.meta.env`, `VITE_` prefix: everything with it is public).
- `forms.md`, `i18n.md`, `auth.md` when the project has them.

## Review and testing hints
- A secret behind a `VITE_` variable is blocking (it ships to the browser).
- Server state copied into a client store instead of the data layer is blocking when `engineering-rules` says so.

## Confirmation before critical commands (workflow.json)
Built in: `npm publish` asks the user first. Add the project's deploy command as a confirmation entry
(`guard.askCommands`, `opencode.bashAsk`).
