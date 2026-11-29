# Agent Instructions

## Scope and sources

- Follow the user's mission requirements and make the smallest change that completes them. Preserve unrelated worktree changes and existing API contracts.
- Use migrations for schema facts, mounted routers for API surface, and current handlers, services, and repositories for behavior. Do not infer features or business rules.
- Read [CONTEXT.md](CONTEXT.md) for current project facts and [INSTRUCTION.md](INSTRUCTION.md) for implementation conventions.

## Safety and approvals

- Never read secret files or values, including `.env`, private keys, credentials, and database dumps. Read `.env.example` only when it contains no real credentials.
- Do not run migrations, seeds, database writes, resets, or other database operations without explicit approval.
- Get explicit approval before schema changes, dependency changes, destructive actions, API or architecture changes beyond the request, Git history or remote operations, and deployment changes.
- Do not commit or push unless asked.

## Validation

- Run the checks requested by the user. For code changes, use TypeScript type checking and the production build when requested.
- Verify endpoint behavior manually through Postman and database state through MySQL or DBeaver only when those checks are part of the task and database operations are authorized.
- This repository has no automated test suite. Do not add automated testing infrastructure unless the user requests it.
