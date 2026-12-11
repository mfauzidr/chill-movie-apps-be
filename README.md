# Chill Movie Apps Backend

A TypeScript and Express 5 backend for a movie and series catalog, user accounts, packages and orders, payment records, personal lists, and watch histories. It uses MySQL through Knex and MySQL2.

## Tech stack

- Node.js and TypeScript
- Express 5, CORS, and Morgan
- Knex and MySQL2
- bcrypt and JSON Web Token for password hashing and authentication
- Multer and Cloudinary for image uploads
- Nodemailer for verification email delivery
- dotenv for environment loading
- Pino for application logging

Development tooling includes tsx, TypeScript, and Prettier.

## Project structure

```text
.
├── api/
│   └── index.ts                     # Imports the server entry point
├── docs/
│   └── API_ENDPOINT_REFERENCE.md    # Detailed endpoint contract
├── src/
│   ├── app.ts                       # Express middleware and root status route
│   ├── middlewares/                 # Authentication, uploads, logging, errors
│   ├── modules/
│   │   ├── auth/
│   │   ├── casts/
│   │   ├── contents/
│   │   ├── email-verification/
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
│   │   ├── config/                  # Database, Knex, mail, and Cloudinary
│   │   ├── database/
│   │   │   ├── migrations/
│   │   │   └── seeds/
│   │   ├── helper/                  # Errors, query parsing, validation, uploads
│   │   ├── logger/
│   │   ├── models/                  # Shared request and response types
│   │   └── routes/                  # Root feature router
│   └── types/
├── package.json
├── server.ts                        # Loads runtime environment and starts listener
└── tsconfig.json
```

Feature modules follow a router → handler → service → repository flow where those layers apply. Routers define endpoints and middleware, handlers translate HTTP requests and responses, services apply validation and business rules, and repositories perform database access. Shared configuration, helpers, and models live under `src/shared`; middleware lives under `src/middlewares`.

`api/index.ts` imports `server.ts`. The server loads the runtime environment and starts the listener; `src/app.ts` configures Express and mounts the shared router. The tree omits generated `dist/` output and installed `node_modules/`.

## Implemented features

- User registration and login with bcrypt-hashed passwords and role-aware access for `admin` and `user`.
- Email verification for accounts with an email address. Verification tokens expire; only their SHA-256 hash is stored, while the raw verification token is sent by email through SMTP. Public registration creates an account without an email; admin-created accounts require one. Order creation requires a verified email.
- Catalog management for genres, casts, producers, movies, and series, including seasons and episodes. Content supports genre, cast, and producer associations and active/inactive state.
- Package and user-package records, order creation, and local payment status updates. The payment code updates application records and does not integrate a payment gateway.
- Per-user lists and watch histories, including progress associated with a movie or series episode.

## API overview

Routes are mounted at the root without an `/api` or version prefix. The API covers authentication and users; catalog metadata and content; movies, seasons, and episodes; packages and user packages; orders and payments; personal lists; and watch histories. `GET /` returns a backend status response.

Protected routes use bearer JWT authentication. Middleware checks the account's active status and allowed role. Owner-scoped routes restrict users to their own UUID; admins can access other users' data where the route permits it.

`GET /contents` supports catalog filters, search, sorting, and pagination. Admin-only `GET /users` supports user filters, search, sorting, and pagination. Both list endpoints default to page 1 with 20 results and accept a maximum page size of 100. See the reference for supported fields and validation.

Successful responses use a `success` and `message` envelope, with `results` where applicable; paginated lists also include metadata. For endpoint paths, access rules, request and response details, query parameters, and errors, see the [API Endpoint Reference](docs/API_ENDPOINT_REFERENCE.md).

## Image uploads

User profile images and content posters and banners are accepted as `multipart/form-data` and uploaded to Cloudinary. The upload middleware uses in-memory storage, checks that files are JPEG, PNG, or WebP by image signature, and limits each file to 5 MiB. User routes accept one image file; content routes accept one poster and one banner file. Cloudinary returns secure URLs that are stored by the application.

## Database overview

Knex migrations under `src/shared/database/migrations` define 18 tables. They establish these relationships:

- Users have UUIDs and unique usernames and emails. Contents link to genres, casts, and producers through junction tables.
- Contents use `movie` or `series` types. Movie duration is stored in `movies`; series are represented by `seasons` and `episodes`.
- Packages may be referenced by orders and user-package records. Orders reference a user and package. Payments reference an order, and `payments.order_uuid` is unique, allowing at most one payment per order.
- My-list and watch-history rows link users to content. A watch-history row may reference an episode.
- `email_verifications` stores one pending verification record per user, including a hashed token and expiration time. Its user foreign key cascades on user deletion.

Migrations enforce declared foreign keys and uniqueness, allowed content, role, and status values, positive movie and episode durations and episode numbers, nonnegative package/order amounts and watch progress, and a valid user-package date range. See the migrations for exact constraints; service validation can impose additional request rules.

## Configuration

The runtime loads `.env.production` when `NODE_ENV=production`, and `.env` otherwise. The listener uses `PORT` and defaults to `8080`. The Knex CLI configuration uses `DB_PORT` or defaults to `3306`; the runtime database configuration reads `DB_PORT` directly.

| Variable       | Purpose                                                   |
| -------------- | --------------------------------------------------------- |
| `NODE_ENV`     | Runtime mode and environment-file selection               |
| `PORT`         | HTTP listener port                                        |
| `DB_HOST`      | MySQL host                                                |
| `DB_PORT`      | MySQL port                                                |
| `DB_USER`      | MySQL username                                            |
| `DB_PASSWORD`  | MySQL password                                            |
| `DB_NAME`      | MySQL database name                                       |
| `JWT_SECRET`   | JWT signing and verification                              |
| `JWT_ISSUER`   | JWT issuer                                                |
| `CLOUD_NAME`   | Cloudinary cloud name                                     |
| `CLOUD_KEY`    | Cloudinary API key                                        |
| `CLOUD_SECRET` | Cloudinary API secret                                     |
| `FRONTEND_URL` | Base URL used to construct verification links             |
| `SMTP_HOST`    | SMTP server hostname                                      |
| `SMTP_PORT`    | SMTP server port                                          |
| `SMTP_SECURE`  | Whether SMTP uses a secure connection (`true` or `false`) |
| `SMTP_USER`    | SMTP authentication username                              |
| `SMTP_PASS`    | SMTP authentication password                              |
| `SMTP_FROM`    | Sender address for verification emails                    |

The Cloudinary and SMTP configuration modules validate their settings when loaded by the application. Configure those integrations before starting the app. The Knex CLI uses the database variables for migration and seed commands.

## Installation and database setup

Requirements: Node.js, npm, and a MySQL database. Configure the database variables before running database scripts, and set the integration variables for the app features you use.

```sh
npm install
npm run migrate
npm run seed
npm run dev
```

**Migration and seed commands write to the configured database.** Review the target database and migration/seed effects before running them. Seeds currently cover contents, genres, content-genre links, movies, seasons, and episode data split across four episode files; they do not populate every module's tables.

## npm scripts

| Script                           | Purpose                                   |
| -------------------------------- | ----------------------------------------- |
| `npm run dev`                    | Run the API entry point with `tsx watch`  |
| `npm run build`                  | Compile TypeScript into `dist/`           |
| `npm start`                      | Run the compiled `dist/server.js`         |
| `npm run typecheck`              | Type-check without emitting files         |
| `npm run format`                 | Format files with Prettier                |
| `npm run format:check`           | Check Prettier formatting without writing |
| `npm run migrate`                | Apply pending migrations                  |
| `npm run migrate:rollback`       | Roll back the latest migration batch      |
| `npm run migrate:list`           | List migration status                     |
| `npm run migrate:make -- <name>` | Create a migration file                   |
| `npm run seed`                   | Run seed files                            |
| `npm run seed:make -- <name>`    | Create a seed file                        |

There is no automated test suite or test script in the current project tree or package scripts.
