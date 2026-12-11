# Agent Instructions

## Scope and sources

- Follow the user's mission requirements and make the smallest change that completes them. Preserve unrelated worktree changes and existing API contracts.
- Use migrations for schema facts, mounted routers for API surface, and current handlers, services, and repositories for behavior. Treat documentation as a guide; verify source when changing code or documenting implementation facts. Do not infer features or business rules.
- Use [CONTEXT.md](CONTEXT.md) for current project facts, [INSTRUCTION.md](INSTRUCTION.md) for implementation conventions, [README.md](README.md) for project overview and setup, [SKILLS.md](SKILLS.md) to find relevant repository skills, and [docs/API_ENDPOINT_REFERENCE.md](docs/API_ENDPOINT_REFERENCE.md) for endpoint contracts.

## Safety and approvals

- Never read secret files or values, including `.env`, private keys, credentials, and database dumps. Read `.env.example` only when it contains no real credentials.
- Do not run migrations, seeds, database writes, resets, or other database operations without explicit approval.
- Get explicit approval before schema changes, dependency changes, destructive actions, API or architecture changes beyond the request, Git history or remote operations, and deployment changes.
- Do not commit or push unless asked.

## Validation

- Run the checks requested by the user. Consult `package.json` for available validation scripts; do not assume checks or scripts that are not present.
- Do not run database-backed checks without explicit approval. Follow [CONTEXT.md](CONTEXT.md) for current test availability and manual verification guidance.
