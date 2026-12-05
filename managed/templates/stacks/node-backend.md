# Stack pack: Node.js backend (NestJS, Express, Fastify, Hono)

Read by `/prd` phase B only. Proposals, not rules: check every command and flag against the versions in the
manifest and the scripts the project already has, and write only what the user approves.
Commands are shown bare: write them in `workflow-rules` through the project's package manager (its exec or a script).

## Detect
`@nestjs/core`, `express`, `fastify` or `hono` in dependencies; a server entry (`main.ts`, `server.ts`, `app.ts`);
`Dockerfile`; queue or job libraries (BullMQ, Agenda).

## Quiet commands (workflow-rules)
- Types: `tsc --noEmit --pretty false` (Nest: the project's `tsconfig.build.json` when it differs).
- Lint: errors only.
- Unit tests: Vitest or Jest quiet (targeted: pass the file). HTTP tests with Supertest or the framework's inject
  (`fastify.inject`, Nest `Test.createTestingModule`) against the isolated test database.
- Default verification: types + lint + targeted tests; build and containers only before the PR.

## Topic files to propose (engineering-rules/references)
- `api-contracts.md`: request validation (zod, class-validator), response shapes, error format and status codes,
  versioning.
- `auth.md`: how the user is read from a request, guards or middleware, ownership checks.
- `errors-and-logging.md`: error classes, mapping to responses, what is logged, no secrets or personal data in logs.
- `jobs.md` (queues, retries, idempotency) and `config.md` (validated env per environment) when present.

## Review and testing hints
- An endpoint without validation of its input, or without an ownership check on another user's resource, is
  blocking.
- A handler that does work a job queue should do (long calls, retries to external APIs) needs a decision.

## Confirmation before critical commands (workflow.json)
Built in: `docker push`, `npm publish` ask the user first. Add the deploy command (`fly deploy`, `kubectl apply`,
`serverless deploy`…) as a confirmation entry (`guard.askCommands`, `opencode.bashAsk`).
