# Chill Movie Apps Backend

TypeScript and Express 5 backend for user, movie and series catalog, package, order, payment, subscription, list, and watch-history APIs. It uses MySQL through Knex and MySQL2.

## Tech stack

- Node.js and TypeScript
- Express 5, CORS, and Morgan
- Knex and MySQL2
- bcrypt for password hashing
- Pino for application logging

## Project structure

```text
.
├── .agents/
│   └── skills/
│       ├── caveman/SKILL.md
│       ├── code-analysis/SKILL.md
│       └── ponytail/SKILL.md
├── api/
│   └── index.ts                 # API entry point used by the dev script
├── src/
│   ├── app.ts                   # Express app and root status route
│   ├── middlewares/
│   │   ├── error.middleware.ts
│   │   └── requestLogger.middleware.ts
│   ├── modules/                 # Each current module has router, handler,
│   │   │                        # service, repository, and model files
│   │   ├── casts/
│   │   ├── contents/
│   │   ├── episodes/
│   │   ├── genres/
│   │   ├── movies/
│   │   ├── my-lists/
│   │   ├── orders/
│   │   ├── packages/
│   │   ├── payments/
│   │   ├── producers/
│   │   ├── seasons/
│   │   ├── user-packages/
│   │   ├── users/
│   │   └── watch-histories/
│   ├── shared/
│   │   ├── config/               # Database and Knex configuration
│   │   ├── database/
│   │   │   ├── migrations/
│   │   │   └── seeds/
│   │   ├── helper/               # Errors, DB error mapping, validation
│   │   ├── logger/
│   │   ├── models/               # Shared response and parameter types
│   │   └── routes/               # Root API router
│   └── types/
│       └── environtment.d.ts
├── AGENTS.md
├── CONTEXT.md
├── INSTRUCTION.md
├── SKILLS.md
├── Makefile
├── package.json
├── package-lock.json
├── server.ts
└── tsconfig.json
```

The tree focuses on project source and documentation; generated `dist/` output and installed `node_modules/` are omitted.

The request flow is router → handler → service → repository. `api/index.ts` imports `server.ts`; the server loads the runtime environment and starts the listener. `src/app.ts` configures Express middleware, static-file serving from `./public`, the root status route, and the shared router. The `public` directory is not currently present in the project tree.

## API

Routes are mounted at the root with no `/api/v1` prefix. `GET /` returns a backend status response. UUID and numeric path identifiers are shown in the table. Successful module responses use `{ success: true, message, results? }`; when present, `results` may be an object or an array. Delete responses may omit `results`. Errors use `{ success: false, message }`. User reads and responses omit passwords.

| Module          | Endpoints                                                                                                                                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth            | `POST /auth/register`; `POST /auth/login`; `POST /auth/verify-email` (authenticated); `POST /auth/resend-verification` (authenticated)                                                                          |
| Users           | `GET /users`; `GET /users/:uuid`; `POST /users`; `PATCH /users/:uuid`; `DELETE /users/:uuid`                                                                                                                    |
| Genres          | `GET /genres`; `GET /genres/:id`; `POST /genres`; `PATCH /genres/:id`; `DELETE /genres/:id`                                                                                                                     |
| Producers       | `GET /producers`; `GET /producers/:id`; `POST /producers`; `PATCH /producers/:id`; `DELETE /producers/:id`                                                                                                      |
| Casts           | `GET /casts`; `GET /casts/:id`; `POST /casts`; `PATCH /casts/:id`; `DELETE /casts/:id`                                                                                                                          |
| Contents        | `GET /contents`; `GET /contents/:uuid`; `POST /contents`; `PATCH /contents/:uuid`; `PATCH /contents/:uuid/deactivate`; `PATCH /contents/:uuid/restore`                                                          |
| Movies          | `GET /movies`; `GET /movies/:content_uuid`; `PATCH /movies/:content_uuid`                                                                                                                                       |
| Seasons         | `GET /contents/:content_uuid/seasons`; `POST /contents/:content_uuid/seasons`; `GET /seasons/:id`; `PATCH /seasons/:id`; `DELETE /seasons/:id`                                                                  |
| Episodes        | `GET /seasons/:season_id/episodes`; `POST /seasons/:season_id/episodes`; `GET /episodes/:id`; `PATCH /episodes/:id`; `DELETE /episodes/:id`                                                                     |
| Packages        | `GET /packages`; `GET /packages/:id`; `POST /packages`; `PATCH /packages/:id`; `PATCH /packages/:id/deactivate`; `PATCH /packages/:id/restore`                                                                  |
| My lists        | `GET /users/:user_uuid/my-lists`; `POST /users/:user_uuid/my-lists`; `DELETE /users/:user_uuid/my-lists/:content_uuid`                                                                                          |
| User packages   | `GET /user-packages`; `GET /user-packages/:id`; `PATCH /user-packages/:id`; `GET /users/:user_uuid/packages`; `POST /users/:user_uuid/packages`                                                                 |
| Orders          | `GET /orders`; `GET /orders/:id`; `GET /users/:user_uuid/orders`; `POST /users/:user_uuid/orders`                                                                                                               |
| Payments        | `GET /payments`; `GET /payments/order/:order_uuid`; `GET /payments/:uuid`; `PATCH /payments/:uuid`                                                                                                              |
| Watch histories | `GET /users/:user_uuid/watch-histories`; `GET /users/:user_uuid/watch-histories/:content_uuid`; `PUT /users/:user_uuid/watch-histories/:content_uuid`; `DELETE /users/:user_uuid/watch-histories/:content_uuid` |

Email verification requires a bearer access token. `POST /auth/verify-email` accepts `{ "token": "<verification-token>" }` and verifies only the authenticated user's email when the token is valid, unexpired, and unused. `POST /auth/resend-verification` requires no request body; it replaces the authenticated user's pending token and sends a new email, subject to a 60-second resend cooldown. Resend is rejected if the authenticated user has no email address or is already verified.

## Database overview

Knex migrations under `src/shared/database/migrations` define 18 tables. They establish these relationships:

- Users have UUIDs and unique usernames and emails. Contents link to genres, casts, and producers through junction tables.
- Contents use `movie` or `series` types. Movie duration is stored in `movies`; series are represented by `seasons` and `episodes`.
- Packages may be referenced by orders and user-package records. Orders reference a user and package. Payments reference an order, and `payments.order_uuid` is unique, allowing at most one payment per order.
- My-list and watch-history rows link users to content. A watch-history row may reference an episode.
- `email_verifications` stores one pending verification record per user, including a hashed token and its expiration time. Its user foreign key cascades on user deletion.

Migrations enforce declared foreign keys and uniqueness, allowed content, role, and status values, positive movie and episode durations and episode numbers, nonnegative package/order amounts and watch progress, and a valid user-package date range. See the migrations for exact constraints; service validation can impose additional request rules.

## Implemented behavior

- Content creation accepts genre, cast, and producer ID arrays and rejects unknown or duplicate IDs. Creating a movie requires a positive integer duration and creates its movie row; a series cannot be created with movie duration. Seasons are limited to series, and episodes require positive episode numbers and durations.
- Contents and packages expose explicit deactivate and restore routes.
- User passwords are hashed with bcrypt. Usernames and emails are unique, and accepted roles are `admin` and `user`.
- Public registration accepts only a username and password. Admin-created users require an email and start unverified. Adding an email or changing it to a non-empty address resets verification and triggers a verification email. Removing an email resets verification and deletes its verification record without sending an email.
- Order creation requires the user's email to be verified. It reads and snapshots the package price, then creates a pending order and pending payment in a transaction. Package prices are nonnegative with at most two decimal places. Current discount and admin fee are zero; a supplied promo code is stored without applying a discount.
- Payment updates accept `pending`, `paid`, `expired`, or `failed`. A changed payment status can transition only from `pending`. Marking a pending order's payment paid completes the order; expiring it cancels the order. The code updates local payment records and does not integrate a payment gateway.
- A user can have at most one my-list row and one watch-history row per content item. Watch-history writes use `PUT` to create or update. Movies cannot reference an episode; series histories require an episode belonging to that series. Progress must be a nonnegative integer and is capped at the movie or episode duration.
- User-package dates require `end_date` later than `start_date`; accepted statuses are `active`, `expired`, and `cancelled`.

## Environment

The runtime and Knex CLI select `.env.production` when `NODE_ENV=production`, and `.env` otherwise. The listener uses `PORT`, falling back to `8080`; the Knex CLI configuration defines a `development` environment and defaults `DB_PORT` to `3306`.

| Variable       | Purpose                                                     |
| -------------- | ----------------------------------------------------------- |
| `NODE_ENV`     | Runtime environment and environment-file selection          |
| `PORT`         | HTTP listener port; defaults to `8080`                      |
| `DB_HOST`      | MySQL host                                                  |
| `DB_PORT`      | MySQL port; Knex CLI defaults to `3306`                     |
| `DB_USER`      | MySQL username                                              |
| `DB_PASSWORD`  | MySQL password                                              |
| `DB_NAME`      | MySQL database name                                         |
| `FRONTEND_URL` | Frontend base URL used to build email verification links    |
| `SMTP_HOST`    | SMTP server hostname                                        |
| `SMTP_PORT`    | SMTP server port                                            |
| `SMTP_SECURE`  | Whether to use a secure SMTP connection (`true` or `false`) |
| `SMTP_USER`    | SMTP authentication username                                |
| `SMTP_PASS`    | SMTP authentication password                                |
| `SMTP_FROM`    | Sender address used for verification emails                 |

## Installation and database setup

Requirements: Node.js, npm, and a MySQL database. Configure the environment variables above before running database scripts.

```sh
npm install
npm run migrate
npm run seed
npm run dev
```

Migration and seed scripts write to the configured database. Seeds currently cover contents, genres, content-genre links, movies, seasons, and episode data split across four episode files; they do not populate every module's tables.

## npm scripts

| Script                           | Purpose                                  |
| -------------------------------- | ---------------------------------------- |
| `npm run dev`                    | Run the API entry point with `tsx watch` |
| `npm run build`                  | Compile TypeScript into `dist/`          |
| `npm start`                      | Run the compiled `dist/server.js`        |
| `npm run typecheck`              | Type-check without emitting files        |
| `npm run migrate`                | Apply pending migrations                 |
| `npm run migrate:rollback`       | Roll back the latest migration batch     |
| `npm run migrate:list`           | List migration status                    |
| `npm run migrate:make -- <name>` | Create a migration file                  |
| `npm run seed`                   | Run seed files                           |
| `npm run seed:make -- <name>`    | Create a seed file                       |

No automated test suite or test script is present in the current project tree and package scripts. Endpoint behavior is verified manually when required.
