# Project Context

This is a TypeScript and Express 5 backend using Knex, MySQL2, Pino, Morgan, and bcrypt. `api/index.ts` imports `server.ts`; the server loads the runtime environment and starts the listener. `src/app.ts` configures Express and mounts the shared router.

## Structure and modules

Feature code lives in `src/modules`. The current modules are users, genres, producers, casts, contents, email-verification, movies, seasons, episodes, packages, my-lists, user-packages, orders, payments, and watch-histories. Most API feature modules have router, handler, service, repository, and model files. Email-verification support lives under `src/modules/email-verification`; its endpoints are exposed through the auth routes rather than a separate router. Shared routing, configuration, database migrations and seeds, helpers, logging, and shared models live under `src/shared`; middleware lives under `src/middlewares`.

The root router mounts these APIs without a version prefix. `GET /` is configured in `src/app.ts`. For the mounted route inventory, see the [API Endpoint Reference](docs/API_ENDPOINT_REFERENCE.md).

## Source facts

- Migrations under `src/shared/database/migrations` define 18 tables and their declared constraints. A table alone does not imply that an API exists.
- Repositories use parameterized raw SQL. User reads omit passwords.
- Success responses have `{ success: true, message, results? }`; `results` may be an object or array. Failures have `{ success: false, message }`.
- Runtime and Knex CLI configuration use `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`. The listener reads `PORT` and falls back to `8080`.
- The current project has no automated test suite or test script. Database state and endpoint behavior are checked manually when requested.

Use current source and migrations for changes to these facts. Do not rely on generated `dist/` output or stale documentation.
