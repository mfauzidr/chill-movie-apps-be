# Chill Movie Apps Backend

TypeScript and Express 5 backend for managing users, movie and series catalog data, subscriptions, orders, payments, and user viewing lists and histories. The project uses MySQL through Knex and MySQL2.

## Tech stack

- Node.js and TypeScript
- Express 5, CORS, and Morgan
- Knex and MySQL2
- bcrypt for password hashing
- Pino for application logging

## Architecture

`api/index.ts` imports `server.ts`, which loads the environment and starts the HTTP listener. `src/app.ts` configures Express middleware, the root status endpoint, and the shared router. Requests flow through module routers, handlers, services, and repositories. Repositories contain parameterized SQL; services validate inputs and apply domain rules.

Each module uses the router, handler, service, repository, and model files where applicable. Shared code for routes, middleware, database configuration and migrations, logging, errors, validation helpers, and response models lives under `src/shared` and `src/middlewares`.

## Database overview

Knex migrations under `src/shared/database/migrations` define these relationships:

- `users` have UUIDs and unique emails. Content is linked to genres, casts, and producers through `content_genres`, `content_casts`, and `content_producers`.
- `contents` represent movies or series. Movie-specific duration is stored in `movies`; series have `seasons`, which contain `episodes`.
- `packages` are referenced by `orders` and `user_packages`. Each order references a user and package and has one associated payment.
- `my_lists` and `watch_histories` link users to content. A watch history may also reference an episode.

The schema enforces identifiers, foreign keys, uniqueness, allowed content and status values, positive durations and episode numbers, nonnegative amounts and progress, and valid user-package date ranges.

## API

All routes are mounted at the root; there is no `/api/v1` prefix. `GET /` returns a backend status response. Collection reads use `GET`, item identifiers are UUIDs or numeric IDs as shown, and successful responses use `{ "success": true, "message": "...", "results"?: [...] }`. Errors use `{ "success": false, "message": "..." }`. User responses omit passwords.

| Module | Endpoints |
| --- | --- |
| Users | `GET /users`; `GET /users/:uuid`; `POST /users`; `PATCH /users/:uuid`; `DELETE /users/:uuid` |
| Genres | `GET /genres`; `GET /genres/:id`; `POST /genres`; `PATCH /genres/:id`; `DELETE /genres/:id` |
| Producers | `GET /producers`; `GET /producers/:id`; `POST /producers`; `PATCH /producers/:id`; `DELETE /producers/:id` |
| Casts | `GET /casts`; `GET /casts/:id`; `POST /casts`; `PATCH /casts/:id`; `DELETE /casts/:id` |
| Contents | `GET /contents`; `GET /contents/:uuid`; `POST /contents`; `PATCH /contents/:uuid`; `PATCH /contents/:uuid/deactivate`; `PATCH /contents/:uuid/restore` |
| Movies | `GET /movies`; `GET /movies/:content_uuid`; `PATCH /movies/:content_uuid` |
| Seasons | `GET /contents/:content_uuid/seasons`; `POST /contents/:content_uuid/seasons`; `GET /seasons/:id`; `PATCH /seasons/:id`; `DELETE /seasons/:id` |
| Episodes | `GET /seasons/:season_id/episodes`; `POST /seasons/:season_id/episodes`; `GET /episodes/:id`; `PATCH /episodes/:id`; `DELETE /episodes/:id` |
| Packages | `GET /packages`; `GET /packages/:id`; `POST /packages`; `PATCH /packages/:id`; `PATCH /packages/:id/deactivate`; `PATCH /packages/:id/restore` |
| MyList | `GET /users/:user_uuid/my-lists`; `POST /users/:user_uuid/my-lists`; `DELETE /users/:user_uuid/my-lists/:content_uuid` |
| UserPackages | `GET /user-packages`; `GET /user-packages/:id`; `PATCH /user-packages/:id`; `GET /users/:user_uuid/packages`; `POST /users/:user_uuid/packages` |
| Orders | `GET /orders`; `GET /orders/:id`; `GET /users/:user_uuid/orders`; `POST /users/:user_uuid/orders` |
| Payments | `GET /payments`; `GET /payments/order/:order_uuid`; `GET /payments/:uuid`; `PATCH /payments/:uuid` |
| WatchHistories | `GET /users/:user_uuid/watch-histories`; `GET /users/:user_uuid/watch-histories/:content_uuid`; `PUT /users/:user_uuid/watch-histories/:content_uuid`; `DELETE /users/:user_uuid/watch-histories/:content_uuid` |

## Implemented rules

- Content type is `movie` or `series`. Creating a movie also creates its movie details and requires a positive integer `duration`; a series cannot be created with a movie duration. Seasons can only be added to series. Episodes require positive episode numbers and durations.
- Content creation accepts genre, cast, and producer ID arrays and rejects unknown or duplicate IDs. Content and packages support explicit deactivate and restore routes.
- User passwords are hashed with bcrypt and are excluded from user reads and responses. User email is unique; roles are `admin` or `user`.
- Package prices are nonnegative and use up to two decimal places. Creating an order reads the package price, stores a price snapshot, creates a pending order and its pending payment in one transaction, and currently sets discount and admin fee to zero. A supplied promo code is stored; no discount is applied.
- Payment status updates accept `pending`, `paid`, `expired`, or `failed`. A changed status can transition only from `pending`; marking a pending order's payment `paid` completes the order, while `expired` cancels it. These routes update payment records; no payment gateway integration is implemented.
- A user can have one MyList row and one watch-history row per content item. Watch-history writes use `PUT` to create or update a row. Movies cannot reference an episode; series require an episode belonging to that series. Progress must be a nonnegative integer and is capped at the movie or episode duration.
- User-package dates must have `end_date` later than `start_date`; statuses are `active`, `expired`, or `cancelled`.

## Environment

Copy `.env.example` to `.env` and set values for your local MySQL instance. The example sets `PORT=3000`; the listener falls back to `8080` only if `PORT` is unset. Runtime and Knex configuration load `.env.production` when `NODE_ENV=production`, and `.env` otherwise. The Knex CLI config defines a `development` environment.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime environment; selects `.env` or `.env.production` |
| `PORT` | HTTP listener port (example: `3000`; fallback: `8080`) |
| `DB_HOST` | MySQL host |
| `DB_PORT` | MySQL port (Knex falls back to `3306`) |
| `DB_USER` | MySQL username |
| `DB_PASSWORD` | MySQL password |
| `DB_NAME` | MySQL database name |

## Installation and database setup

Requirements: Node.js, npm, and a MySQL database. Create the database named by `DB_NAME`, then configure `.env` before running the database scripts.

```sh
npm install
npm run migrate
npm run seed
npm run dev
```

The migration command applies pending schema migrations to the configured database. The seed command runs the seed files in `src/shared/database/seeds`: sample contents, genres, content-genre links, movies, seasons, and episode data split across four files. Seeds do not populate every module's tables. Migration and seed commands write to the configured database; use the intended development database.

## npm scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Run the API entry point with `tsx watch` |
| `npm run build` | Compile TypeScript into `dist/` |
| `npm start` | Run the compiled `dist/server.js` |
| `npm run typecheck` | Type-check without emitting files |
| `npm run migrate` | Apply pending migrations |
| `npm run migrate:rollback` | Roll back the latest migration batch |
| `npm run migrate:list` | List migration status |
| `npm run migrate:make -- <name>` | Create a migration file |
| `npm run seed` | Run seed files |
| `npm run seed:make -- <name>` | Create a seed file |

There is no automated test suite in this repository. Endpoint checks are performed manually.
