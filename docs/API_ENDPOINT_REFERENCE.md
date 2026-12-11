# API Endpoint Reference

This reference describes the routes currently mounted by the application source. Paths have no `/api` or version prefix. `{parameter}` denotes a path parameter; the source names are shown as `:parameter` in the endpoint paths. The root status route is defined in `src/app.ts`; feature routes are mounted by `src/shared/routes/index.ts`.

## Shared behavior

### Request handling and headers

- The application installs JSON and URL-encoded (`extended: false`) body parsers. CORS allows `Authorization`, `x-headers`, and `Content-Type`; the allowed methods are `GET`, `POST`, `PATCH`, `DELETE`, and `PUT`.
- Routes protected by authentication require `Authorization: Bearer <JWT>`. The token is verified with the configured issuer and signing secret, must contain numeric `id`, string `uuid`, and string `role`, and is rejected if the corresponding user is no longer active. Tokens created by login expire after 15 minutes.
- Role checks return `401` for a missing, malformed, invalid, or inactive-user token and `403` for a role that is not allowed. Owner-scoped routes allow an admin to access any supplied user UUID; a non-admin must use their own UUID.
- File-upload routes use `multipart/form-data`. The upload middleware accepts JPEG, PNG, and WebP image signatures, with a 5 MiB per-file limit. Unexpected file fields, too many files, invalid file types, or invalid multipart normalization return `400`.
- `GET /` returns `{ success, message, environment }`. Feature success responses use `{ success: true, message, results? }`; `results` can be an object or an array. Some list routes also return a `meta` object. Delete responses omit `results`.
- Errors handled by the router-mounted global handler use `{ success: false, message }`. Expected `AppError`s use their declared status; unhandled errors reaching that handler return `500` with `Internal Server Error`. Unmapped database errors return `500` with `Database error.`. Database duplicate-key and referenced-row conflicts map to `409`; null/too-long input and missing referenced rows map to `400`. Malformed JSON is rejected by `express.json()` before the router is mounted. Although the router error handler contains a malformed-JSON branch, the app has no application-level error handler after the parser; the source does not establish the response body or message for parser errors.
- The shared router returns `404 { success: false, message: "Not Found" }` for an unregistered route. Some registered collection routes instead return a route-specific `404` when their collection is empty; this is recorded below.

### Authentication and ownership

`admin` and `user` are the role values checked by middleware. The role check and, where noted, UUID ownership check are performed before handlers run. `GET /orders/:id` has an additional service/repository ownership filter for non-admin callers. The nested user-package routes are admin-only even though their paths contain a user UUID.

### Common response shapes

- Paginated user/content list: `{ success, message, meta: { total_count, filtered_count, current_page, per_page, total_pages }, results: [...] }`.
- Other successful list/detail operations: `{ success: true, message, results: [...] }` (some result values are a single object or a returned row array, as described per endpoint).
- Successful mutation without a returned record: `{ success: true, message }`.

## Endpoint inventory

The inventory below has 70 registered application endpoints: 1 root route and 69 feature routes. CORS preflight handling and files that might be served by Express static middleware are not separately listed as API endpoints.

## Root

### `GET /`

- **Access:** Public.
- **Request:** No path/query parameters or body.
- **Success:** `200`; `{ success: true, message: "Backend is running well 🚀", environment: <NODE_ENV or "development"> }`.

## Auth

Sources: [router](../src/modules/auth/auth.router.ts), [handler](../src/modules/auth/auth.handler.ts), [service](../src/modules/auth/auth.service.ts), [repository](../src/modules/auth/auth.repository.ts), email-verification service/repository, and [auth middleware](../src/middlewares/auth.middleware.ts).

### `POST /auth/register`

- **Access:** Public.
- **Request:** JSON object with exactly `username` and `password`. Username must be a string of 6–50 Unicode code points with no whitespace. Password must be a string of 8–50 code points with no whitespace and must differ from the username.
- **Behavior:** Creates a `user` account with no email, hashes the password with bcrypt, and initializes the account unverified.
- **Success:** `201`; `{ success: true, message: "User registered successfully", results: [user] }`. The returned record contains `id: number`, `uuid: string`, `username: string`, `email: string | null`, `role: string`, `image: string | null`, `is_active` (model type `boolean`), `created_at: Date`, and `updated_at: Date | null`. The registration repository does not select `is_verified`; `password` is omitted. The repository returns raw SQL values without explicitly converting the TINYINT field to a JavaScript boolean.
- **Errors:** `400` for invalid body, extra fields, or invalid username/password; `409` if the username already exists.

### `POST /auth/login`

- **Access:** Public.
- **Request:** JSON object containing `username` and `password`; extra fields are not rejected by this handler. Username must be a non-empty string without whitespace; password must be a non-empty string.
- **Behavior:** Compares the bcrypt hash and rejects inactive accounts. The handler does not require email verification to log in. The signed JWT contains the user `id`, `uuid`, and `role`, has a 15-minute expiry, and uses the configured issuer.
- **Success:** `200`; `{ success: true, message: "Login successful", results: [{ token }], uuid }`.
- **Errors:** `400` for invalid body/username/password; `401` for unknown username, wrong password, or inactive account (the credential failure message is generic).

### `POST /auth/verify-email`

- **Access:** Authenticated `admin` or `user`; applies to the authenticated account only.
- **Request:** JSON object with `token`, a non-empty string of at most 255 characters.
- **Behavior:** Hashes the supplied token, checks that it belongs to the authenticated user, is unused, and has not expired; then marks that user verified and deletes the verification row in a transaction.
- **Success:** `200`; `{ success: true, message: "Email verified successfully" }`.
- **Errors:** `400` for invalid or expired tokens; `401` for failed authentication; `403` for a disallowed authenticated role.

### `POST /auth/resend-verification`

- **Access:** Authenticated `admin` or `user`; resends for the authenticated account only.
- **Request:** No body is required or read by the handler.
- **Behavior:** Requires an existing, unverified account with an email. Replaces its pending verification token. A resend within 60 seconds of the previous verification record is rate limited. New tokens expire after 30 minutes. Email delivery failure returns a service error after the replacement token has been committed.
- **Success:** `200`; `{ success: true, message: "Verification email sent" }`.
- **Errors:** `400` if no email is set; `401` authentication failure; `403` disallowed role; `404` user not found; `409` if already verified; `429` resend cooldown; `503` if email delivery fails.

## Users

Sources: [router](../src/modules/users/users.router.ts), [handler](../src/modules/users/users.handler.ts), [service](../src/modules/users/users.service.ts), [repository](../src/modules/users/users.repository.ts), [model](../src/modules/users/users.model.ts), upload/auth middleware, and the user/email-verification migrations.

User records returned by `/users` routes contain `id: number`, `uuid: string`, `username: string`, `email: string | null`, `role: string`, `image: string | null`, `is_active` and `is_verified` (both declared as `boolean` in the model), `created_at: Date`, and `updated_at: Date | null`. The repository selects these fields without `password` and returns raw SQL rows without explicitly converting the TINYINT fields to JavaScript booleans. JSON serialization turns date values into strings.

### `GET /users`

- **Access:** Admin.
- **Query:** `role` (`admin` or `user`), `is_active` (`true`/`false`), `is_verified` (`true`/`false`), `search` (trimmed length 3–50), `sort_by` (`username` or `created_at`), `sort_order` (`asc`/`desc`, only with `sort_by`), `page` (default 1), `limit` (default 20, maximum 100). Unknown, repeated/non-string, or invalid query values are rejected. Pagination offset must be safe as an integer.
- **Success:** `200`; paginated shape from shared behavior, with each result using the user record fields above.
- **Errors:** `400` invalid query; `401` authentication failure; `403` non-admin; database failures as described above.

### `GET /users/:uuid`

- **Access:** Admin or owning user.
- **Request:** Path `uuid` is passed to the repository; the handler checks that it is present. No query parameters or body.
- **Success:** `200`; `{ success: true, message: "User Retrieved Successfully.", results: [user] }`, with the user record fields above.
- **Errors:** `400` missing UUID; `401` authentication failure; `403` another user's UUID for non-admin; `404` user not found.

### `POST /users`

- **Access:** Admin.
- **Request:** JSON or multipart form. Accepted body fields: `username`, `email`, `password`, optional `role`, `image`, and `is_active`. `email` is required here; role, when supplied, must be `admin` or `user`. An optional uploaded image uses multipart field `image`; the middleware accepts one file up to 5 MiB.
- **Validation/behavior:** Username is trimmed, 6–50 characters, and cannot contain whitespace. Email is trimmed, must match the service's email format, and is limited to 255 characters. Password is 8–50 characters, has no whitespace, and must differ from the username. Password is hashed. The account starts unverified; the service creates a verification token and sends email. Uploaded image is stored through the configured image uploader. The `is_active` field is accepted by the service but has no explicit service-level type check. The user and verification row are committed before email delivery; a `503` delivery failure can therefore follow a successful database insert.
- **Success:** `201`; `{ success: true, message: "User Created Successfully.", results: [user] }`, with the user record fields above.
- **Errors:** `400` invalid fields/body/input or upload; `401` authentication failure; `403` non-admin; `409` duplicate email/username; `502` image upload failure; `503` verification email delivery failure (the user and verification row may already exist).

### `PATCH /users/:uuid`

- **Access:** Admin or owning user; only admins can change `role`.
- **Request:** JSON or multipart form, partial fields from `POST /users`; optional uploaded image field `image`. Empty update is rejected. Multipart upload limit/type rules are shared.
- **Validation/behavior:** Supplied username, email, password, and role are validated as for creation. Password changes are hashed. A changed email resets verification, replaces the pending verification record, and sends a verification email; setting email to `null` clears verification and removes its token without sending mail. `is_active` and direct `image` fields have no explicit service-level type validation. Email-related changes are committed before delivery; a `503` may follow a persisted update.
- **Success:** `200`; `{ success: true, message: "User updated successfully", results: [user] }`, with the user record fields above.
- **Errors:** `400` invalid fields/body/input or upload; `401` authentication failure; `403` another user's UUID or non-admin role change; `404` user not found; `409` duplicate email; `502` image upload failure; `503` email delivery failure (the email/user update may already be persisted).

### `DELETE /users/:uuid`

- **Access:** Admin.
- **Request:** Path `uuid`; no body.
- **Behavior:** Deletes the user. Database foreign-key restrictions/cascades determine related-row effects; the email-verification relation cascades on user deletion.
- **Success:** `200`; `{ success: true, message: "User deleted successfully" }`.
- **Errors:** `400` missing UUID; `401` authentication failure; `403` non-admin; `404` user not found; `409` if a referenced record prevents deletion.

## Genres, producers, and casts

Each module has public collection/detail reads and admin-only create/update/delete. Result records contain `id: number`, `name: string`, `created_at` (model type `Date`; non-null in the migrations), and `updated_at` (nullable in the migrations). The genre model declares `updated_at` as `Date`, while producer and cast models declare `Date | null`; all three repositories return raw SQL rows without date conversion. On the JSON wire, a driver-returned `Date` serializes as a string; the raw repository value is otherwise passed through. All detail IDs must be positive integers. Create and update require a JSON object with only `name`, a non-empty trimmed string. Genre names are limited to 100 characters; producer and cast names to 255.

Sources: [genres router](../src/modules/genres/genres.router.ts), [genres handler](../src/modules/genres/genres.handler.ts), [genres service](../src/modules/genres/genres.service.ts), [genres repository](../src/modules/genres/genres.repository.ts), [genres model](../src/modules/genres/genres.model.ts); corresponding `producers.*` and `casts.*` files; plus the relevant table and content-junction migrations.

| Method and path | Access | Success and route-specific errors |
|---|---|---|
| `GET /genres` | Public | `200` with `results: [genre]`; `404` `No Data Found` when empty. |
| `GET /genres/:id` | Public | `200` with `results: [genre]`; `400` invalid ID; `404` missing genre. |
| `POST /genres` | Admin | `201` with created genre array; `400` validation; `409` duplicate name. |
| `PATCH /genres/:id` | Admin | `200` with updated genre array; `400` invalid ID/body; `404` missing genre; `409` duplicate name. Body requires `name`. |
| `DELETE /genres/:id` | Admin | `200` without results; `400` invalid ID; `404` missing genre; `409` if still referenced by content. |
| `GET /producers` | Public | `200` with `results: [producer]`; `404` `No Data Found` when empty. |
| `GET /producers/:id` | Public | `200` with `results: [producer]`; `400` invalid ID; `404` missing producer. |
| `POST /producers` | Admin | `201` with created producer array; `400` validation; `409` duplicate name (also constrained by the unique-name migration). |
| `PATCH /producers/:id` | Admin | `200` with updated producer array; `400` invalid ID/body; `404` missing producer; `409` duplicate name. Body requires `name`. |
| `DELETE /producers/:id` | Admin | `200` without results; `400` invalid ID; `404` missing producer; `409` if still referenced by content. |
| `GET /casts` | Public | `200` with `results: [cast]`; `404` `No Data Found` when empty. |
| `GET /casts/:id` | Public | `200` with `results: [cast]`; `400` invalid ID; `404` missing cast. |
| `POST /casts` | Admin | `201` with created cast array; `400` validation. |
| `PATCH /casts/:id` | Admin | `200` with updated cast array; `400` invalid ID/body; `404` missing cast. Body requires `name`. |
| `DELETE /casts/:id` | Admin | `200` without results; `400` invalid ID; `404` missing cast; `409` if linked to content. |

## Contents

Sources: [router](../src/modules/contents/contents.router.ts), [handler](../src/modules/contents/contents.handler.ts), [service](../src/modules/contents/contents.service.ts), [repository](../src/modules/contents/contents.repository.ts), [model](../src/modules/contents/contents.model.ts), upload middleware, image uploader, and content/junction/movie migrations.

Content result records contain `id: number`, `uuid: string`, `title: string`, `release_date: string`, `synopsis: string`, `age_rating: string`, `poster: string`, `banner: string`, `content_type: "movie" | "series"`, `is_premium` and `is_active` (model type `boolean`), `created_at: Date`, `updated_at: Date | null`, and `genres`, `casts`, and `producers` arrays of `{ id: number, name: string }`. The repository returns raw selected rows and JSON aggregates cast to the model without explicitly converting TINYINT fields; JSON serialization turns date values into strings.

### `GET /contents`

- **Access:** Public.
- **Query:** `content_type` (`movie`/`series`), `genre` (trimmed non-empty, at most 100 characters), `cast_id` and `producer_id` (positive integers), `is_premium` (`true`/`false`), `search` (trimmed non-empty, at most 255 characters), `sort_by` (`title`, `release_date`, `created_at`), `sort_order` (`asc`/`desc`, requires `sort_by`), `page` (default 1), `limit` (default 20, maximum 100). Unknown, duplicate/non-string, or invalid values return `400`.
- **Behavior:** Returns only active contents. Search matches title; filters combine. `total_count` counts all active content before filters; `filtered_count` counts after filters. Default ordering is ID ascending; requested sorting adds ID ascending as a tie-breaker.
- **Success:** `200`; paginated shape from shared behavior, with each result using the content fields above.
- **Errors:** `400` invalid query.

### `GET /contents/:uuid`

- **Access:** Public.
- **Behavior:** Reads only active content.
- **Success:** `200`; `{ success: true, message: "Content Retrieved Successfully.", results: [content] }`, with the content fields above.
- **Errors:** `400` if UUID is absent; `404` if missing or inactive.

### `POST /contents`

- **Access:** Admin.
- **Request:** JSON or multipart form. Required fields: `title`, `release_date`, `synopsis`, `age_rating`, `content_type`, `poster`, and `banner`. For each of `poster` and `banner`, supply either a text value that is non-empty after trimming or its corresponding uploaded file; text values are trimmed by the service, and no service-level maximum length is set for these two fields. Optional `is_premium`, `is_active`, `genre_ids`, `cast_ids`, and `producer_ids`; `duration` is required for a movie and forbidden for a series. Multipart `genre_ids`, `cast_ids`, and `producer_ids` must be JSON-array strings; multipart `duration` must be a JSON number string. For multipart `is_active`, the only accepted supplied values are the exact strings `true` and `false`; the upload middleware converts either to a boolean before the service runs. Upload fields are `poster` and `banner`, each at most one file; total maximum is two files.
- **Validation/behavior:** Release date must be a valid `YYYY-MM-DD`; content type is `movie` or `series`; title is at most 255 characters and age rating at most 10. Relation IDs must be positive, unique integers and exist. Movie duration must be a positive integer. JSON `is_active` has no field-specific type or value validation, and any supplied JSON value is discarded when the service builds the insert data. A valid multipart `is_active` is likewise normalized and then discarded. If `is_active` is omitted or supplied in either format, the insert omits that column; the contents migration's database default sets it to active. Images are uploaded to the image service. A movie record is created with the content in a transaction.
- **Success:** `201`; `{ success: true, message: "Content Created Successfully.", results: [content] }`, with the content fields above.
- **Errors:** `400` invalid body/fields/date/type/IDs/duration or upload; `401`/`403` authentication; `502` image upload failure; database conflicts/errors as shared behavior.

### `PATCH /contents/:uuid`

- **Access:** Admin.
- **Request:** JSON or multipart partial fields from `POST /contents`, except `is_active`, relation ID arrays, and `duration` are not accepted. An explicit JSON `is_active` value of any type is rejected with `400` as an unsupported field. For multipart, a supplied `is_active` must first be exactly the string `true` or `false` (otherwise upload normalization returns `400`); either accepted string is converted to a boolean and then rejected by service field validation with `400`. Omitting `is_active` is allowed. Uploaded poster/banner replace their URL fields.
- **Behavior:** An update with no other accepted fields or uploaded images is rejected. Omitting `is_active` leaves its stored value unchanged; this endpoint cannot change it. A requested switch to `movie` is rejected with `409`; a switch to `series` is rejected when the content already has a movie row. The current subtype records therefore prevent changing a movie to a series or a series to a movie. The ordinary `GET /contents` and `GET /contents/:uuid` routes expose active content only; this PATCH returns the repository result for the supplied UUID, including an inactive row if one is updated.
- **Success:** `200`; `{ success: true, message: "Content Updated Successfully.", results: [content] }`, with the content fields above.
- **Errors:** `400` invalid body/fields/date/type/upload; `401`/`403` authentication; `404` if not found; `409` conflicting subtype records; `502` image upload failure.

### `PATCH /contents/:uuid/deactivate` and `PATCH /contents/:uuid/restore`

- **Access:** Admin.
- **Request:** Path UUID; no body.
- **Behavior:** Set `is_active` false or true. These endpoints return the record including inactive state; ordinary content detail/list and movie/season/episode read paths filter inactive content.
- **Success:** `200`; `{ success: true, message, results: [content] }`.
- **Errors:** `400` missing UUID; `401`/`403` authentication; `404` if the UUID does not exist.

## Movies

Sources: [router](../src/modules/movies/movies.router.ts), [handler](../src/modules/movies/movies.handler.ts), [service](../src/modules/movies/movies.service.ts), [repository](../src/modules/movies/movies.repository.ts), [model](../src/modules/movies/movies.model.ts), and movie/content migrations.

| Method and path | Access | Request, behavior, success, and errors |
|---|---|---|
| `GET /movies` | Public | No query/body. Returns active movie records ordered by movie ID. `200` with `results: [movie]`; `404` `No Data Found` when empty. |
| `GET /movies/:content_uuid` | Public | Returns movie details only if the content exists, is type `movie`, and is active. `200` with `results: [movie]`; `404` otherwise. |
| `PATCH /movies/:content_uuid` | Admin | JSON body must contain only `duration`, a positive integer. Updates duration for an existing movie regardless of its content `is_active` value; the repository returns the movie with inactive content included. `200` with `results: [movie]`; `400` invalid body/field/duration; `401`/`403` authentication; `404` when the UUID does not identify a movie record. |

Movie results contain `content_uuid: string`, `duration: number`, `created_at: Date`, and `updated_at: Date | null` according to the model/schema. The repository returns raw SQL rows without explicit date conversion; when the driver returns `Date` objects, JSON serialization emits strings.

## Seasons

Sources: [router](../src/modules/seasons/seasons.router.ts), [handler](../src/modules/seasons/seasons.handler.ts), [service](../src/modules/seasons/seasons.service.ts), [repository](../src/modules/seasons/seasons.repository.ts), [model](../src/modules/seasons/seasons.model.ts), and season/content migrations.

| Method and path | Access | Request, behavior, success, and errors |
|---|---|---|
| `GET /contents/:content_uuid/seasons` | Public | Returns seasons for a series; the query filters out seasons whose parent content is inactive. `200` with `results: [season]`, including an empty array if the series has no visible seasons (including an inactive series). `400` missing content UUID; `404` if the content is not a series. |
| `POST /contents/:content_uuid/seasons` | Admin | JSON body exactly `{ "name": string }`; non-empty after trim, at most 100 characters. Only series content accepts seasons. `201` with `results: [season]`; `400` invalid body/name or non-series; `401`/`403` authentication; `404` content missing; duplicate content/name may return database `409`. |
| `GET /seasons/:id` | Public | Positive integer season ID. Returns the season only when its parent content is active. `200` with `results: [season]`; `400` invalid ID; `404` missing/inactive-parent season. |
| `PATCH /seasons/:id` | Admin | Positive integer ID and JSON `{ "name": string }`; same name validation as create. `200` with `results: [season]`; `400` invalid ID/body/name; `401`/`403` authentication; `404` missing season. |
| `DELETE /seasons/:id` | Admin | Positive integer ID, no body. `200` without results; `400` invalid ID; `401`/`403` authentication; `404` missing season; `409` if episode rows prevent deletion. |

Season results contain `id: number`, `content_uuid: string`, `name: string`, `created_at: Date`, and `updated_at: Date | null` according to the schema. The model declares `updated_at` as non-null `Date`, but the migration allows `NULL`; the repository returns raw SQL rows without date conversion. When the driver returns `Date` objects, JSON serialization emits strings.

## Episodes

Sources: [router](../src/modules/episodes/episodes.router.ts), [handler](../src/modules/episodes/episodes.handler.ts), [service](../src/modules/episodes/episodes.service.ts), [repository](../src/modules/episodes/episodes.repository.ts), [model](../src/modules/episodes/episodes.model.ts), and episode/season/watch-history migrations.

| Method and path | Access | Request, behavior, success, and errors |
|---|---|---|
| `GET /seasons/:season_id/episodes` | Public | Positive integer season ID. Returns episodes ordered by episode number; the query filters out episodes whose parent content is inactive. `200` with `results: [episode]`, possibly empty (including when the series parent is inactive); `400` invalid ID; `404` missing season or non-series parent. |
| `POST /seasons/:season_id/episodes` | Admin | JSON body requires positive integer `episode_number` and `duration`; optional `title` may be string (at most 255 characters) or `null`. Only those fields are allowed. `201` with `results: [episode]`; `400` invalid ID/body/field/number/duration or non-series parent; `401`/`403` authentication; `404` missing season; `409` duplicate episode number in season. |
| `GET /episodes/:id` | Public | Positive integer ID; returns only if parent content is active. `200` with `results: [episode]`; `400` invalid ID; `404` missing/inactive-parent episode. |
| `PATCH /episodes/:id` | Admin | Partial JSON body with one or more of `title`, `episode_number`, `duration`; fields must be valid as for create. `200` with `results: [episode]`; `400` invalid ID/body/field/value or empty update; `401`/`403` authentication; `404` missing episode; `409` duplicate episode number. |
| `DELETE /episodes/:id` | Admin | Positive integer ID, no body. `200` without results; `400` invalid ID; `401`/`403` authentication; `404` missing episode; `409` if watch-history references prevent deletion. |

Episode results contain `id: number`, `season_id: number`, `title: string | null`, `episode_number: number`, `duration: number`, `created_at: Date`, and `updated_at: Date | null` according to the schema. The repository returns raw SQL rows without date conversion; when the driver returns `Date` objects, JSON serialization emits strings.

## Packages

Sources: [router](../src/modules/packages/packages.router.ts), [handler](../src/modules/packages/packages.handler.ts), [service](../src/modules/packages/packages.service.ts), [repository](../src/modules/packages/packages.repository.ts), [model](../src/modules/packages/packages.model.ts), and package/order/user-package migrations.

### `GET /packages` and `GET /packages/:id`

- **Access:** Public. Detail ID must be a positive integer.
- **Behavior:** Repository does not filter inactive packages, so these reads include inactive rows. Deactivation only changes the `is_active` flag; it does not prevent order creation or admin user-package assignment, which also do not check the flag.
- **Success:** `200`; `results` is an array of package records: `id: number`, `uuid: string`, `name: string`, `price` (model type `number`; database `DECIMAL(12,2)`), `benefits: string`, `tnc: string`, `is_active` (model type `boolean`; database `TINYINT(1)`), `created_at: Date`, and `updated_at: Date | null`. The repository returns raw SQL rows without converting the decimal, TINYINT, or date fields, so their JSON wire representations follow the database driver's returned values; when a date is a JavaScript `Date`, JSON serialization emits a string. `GET /packages` returns `404 No Data Found` when empty; detail returns `404 Package Not Found` when missing.
- **Errors:** `400` invalid detail ID.

### `POST /packages`

- **Access:** Admin.
- **Request:** JSON with exactly `name`, `price`, `benefits`, and `tnc`. Name is non-empty and at most 100 characters; benefits and terms are non-empty; price is a finite non-negative number, at most `9999999999.99` and no more than two decimal places.
- **Success:** `201`; package array in `results`.
- **Errors:** `400` invalid body/field/value; `401`/`403` authentication.

### `PATCH /packages/:id`

- **Access:** Admin.
- **Request:** Positive integer ID; non-empty partial JSON body using only create fields with the same field validation. Empty update is rejected.
- **Success:** `200`; updated package array in `results`.
- **Errors:** `400` invalid ID/body/field/value; `401`/`403` authentication; `404` missing package.

### `PATCH /packages/:id/deactivate` and `PATCH /packages/:id/restore`

- **Access:** Admin.
- **Request:** Positive integer ID; no body. Sets `is_active` false/true.
- **Success:** `200`; updated package array in `results`.
- **Errors:** `400` invalid ID; `401`/`403` authentication; `404` missing package.

## My lists

Sources: [router](../src/modules/my-lists/my-lists.router.ts), [handler](../src/modules/my-lists/my-lists.handler.ts), [service](../src/modules/my-lists/my-lists.service.ts), [repository](../src/modules/my-lists/my-lists.repository.ts), [model](../src/modules/my-lists/my-lists.model.ts), auth middleware, and my-list/content/user migrations.

All three endpoints require an authenticated admin or user and enforce user UUID ownership for non-admins. User and content UUIDs must be 36 characters (the service checks length; it does not apply the stricter UUID pattern used by watch history).

My-list result records contain `id: number`, `user_uuid: string`, `content_uuid: string`, `created_at: Date`, and nested `content: { uuid: string, title: string, poster: string, banner: string, content_type: "movie" | "series" }`. JSON serialization turns `created_at` into a string. The repository joins contents without an `is_active` filter, so reads still return saved entries for deactivated content. Adding an entry checks that the content UUID exists through the database reference, but does not require active content.

| Method and path | Request and behavior | Success and errors |
|---|---|---|
| `GET /users/:user_uuid/my-lists` | No body/query. Returns that user's entries ordered by entry ID, including entries for deactivated content. | `200` with `results: [entry]`, including empty list; `400` invalid user UUID; `401`/`403` auth/ownership. |
| `POST /users/:user_uuid/my-lists` | JSON object exactly `{ "content_uuid": string }`; duplicate user/content pairs are disallowed by unique constraint. | `201` with `results: [entry]`; `400` invalid body/field/UUID or missing content reference; `401`/`403` auth/ownership; `409` duplicate entry. |
| `DELETE /users/:user_uuid/my-lists/:content_uuid` | No body. Deletes the matching pair. | `200` without results; `400` invalid UUID; `401`/`403` auth/ownership; `404` entry missing; `409` is not expected for this operation. |

## User packages

Sources: [router](../src/modules/user-packages/user-packages.router.ts), [handler](../src/modules/user-packages/user-packages.handler.ts), [service](../src/modules/user-packages/user-packages.service.ts), [repository](../src/modules/user-packages/user-packages.repository.ts), [model](../src/modules/user-packages/user-packages.model.ts), and package/user-package migrations.

All endpoints are **admin-only**, including routes nested under `/users/:user_uuid`. Each result contains `id: number`, `user_uuid: string`, `package_uuid: string`, `start_date` and `end_date` (`Date | string` in the model and returned from raw `DATETIME` columns), `status: "active" | "expired" | "cancelled"`, `created_at: Date`, `updated_at: Date | null`, and nested `package: { uuid: string, name: string, price: number }` in the model. The repository maps the selected columns into this shape but does not convert the date or decimal values; the nested `price` is selected from a `DECIMAL(12,2)` column and passed through. A driver-returned `Date` serializes as a JSON string; other raw driver representations are not normalized. Assignment validates that user and package UUIDs are well-formed and that referenced rows exist, but does not require the package to be active. Status and dates are supplied/updated by the admin; this route does not derive subscription status from payment state.

| Method and path | Request and behavior | Success and errors |
|---|---|---|
| `GET /user-packages` | No query/body; returns all rows ordered by ID. | `200` with `results: [userPackage]`, including empty array; `401`/`403` authentication/role. |
| `GET /user-packages/:id` | Positive integer ID. | `200` with `results: [userPackage]`; `400` invalid ID; `401`/`403`; `404` missing record. |
| `PATCH /user-packages/:id` | Positive integer ID; non-empty partial JSON body with only `start_date`, `end_date`, and/or `status`. Dates must use `YYYY-MM-DD HH:mm:ss` or `YYYY-MM-DDTHH:mm:ss`; end must be later than start. Status is `active`, `expired`, or `cancelled`. | `200` with updated record array; `400` invalid ID/body/field/date/status/range; `401`/`403`; `404` missing record. |
| `GET /users/:user_uuid/packages` | Positive-format UUID validation (36-char UUID pattern); no body/query. | `200` with records array, possibly empty; inactive packages remain included through the joined package data; `400` invalid UUID; `401`/`403` authentication/role. |
| `POST /users/:user_uuid/packages` | JSON fields required: `package_uuid`, `start_date`, `end_date`, `status`. Same UUID/date/status validation and date ordering as update. Package activation is not checked. | `201` with created record array; `400` invalid body/fields/UUID/date/status/range; `401`/`403`; `400` missing user/package reference from DB. |

## Orders

Sources: [router](../src/modules/orders/orders.router.ts), [handler](../src/modules/orders/orders.handler.ts), [service](../src/modules/orders/orders.service.ts), [repository](../src/modules/orders/orders.repository.ts), [model](../src/modules/orders/orders.model.ts), auth middleware, and user/package/order/payment migrations.

### `GET /orders`

- **Access:** Admin.
- **Request:** No query/body.
- **Success:** `200`; `{ success: true, message: "Orders Retrieved Successfully.", results: [order] }`, possibly empty. Order records contain `id: number`, `uuid: string`, `user_uuid: string`, `package_uuid: string`, `promo_code: string | null`, `package_price: string`, `discount: string`, `admin_fee: string`, `total_amount: string`, `status: "pending" | "completed" | "cancelled"`, `created_at: Date`, and `updated_at: Date | null`. JSON serialization turns date values into strings.
- **Errors:** `401`/`403` authentication/role.

### `GET /orders/:id`

- **Access:** Admin or user. Admin can read any order; a user receives only an order where `user_uuid` equals their token UUID.
- **Request:** Positive integer order ID; no body/query.
- **Success:** `200` with `results: [order]`.
- **Errors:** `400` invalid ID; `401`/`403` auth/role; `404` missing order or order not owned by non-admin caller.

### `GET /users/:user_uuid/orders`

- **Access:** Admin or owning user.
- **Request:** User UUID must match the service's UUID pattern for non-admins; no body/query.
- **Success:** `200` with order array, possibly empty.
- **Errors:** `400` invalid UUID; `401`/`403` authentication/ownership.

### `POST /users/:user_uuid/orders`

- **Access:** Admin or owning user.
- **Request:** JSON object with required `package_uuid`, `payment_method`; optional `promo_code` string up to 50 code points or `null`. No other fields allowed. Package UUID must match UUID pattern; payment method must be non-empty after trim and at most 50 code points.
- **Behavior:** User must exist and have verified email. Reads the package price and snapshots it into the order. The price lookup does not filter by `is_active`, so an inactive package can be ordered. Current discount and admin fee are zero; promo code is stored but not applied. Creates a pending order and pending payment in one transaction. The payment method is stored in the payment record, not the order response.
- **Success:** `201`; created order array in `results` (order status is `pending`).
- **Errors:** `400` invalid body/field/UUID/payment method/promo code; `401`/`403` authentication/ownership; `403` email not verified; `404` missing user/package; DB failures as shared behavior.

## Payments

Sources: [router](../src/modules/payments/payments.router.ts), [handler](../src/modules/payments/payments.handler.ts), [service](../src/modules/payments/payments.service.ts), [repository](../src/modules/payments/payments.repository.ts), [model](../src/modules/payments/payments.model.ts), and order/payment migrations.

All endpoints are admin-only. Payment result records contain `id: number`, `uuid: string`, `order_uuid: string`, `amount: string` in the model (selected from the order's `DECIMAL(12,2)` `total_amount`), `payment_method: string`, `payment_code: string | null`, `status: "pending" | "paid" | "expired" | "failed"`, `expired_at: Date | null`, `paid_at: Date | null`, `created_at: Date`, and `updated_at: Date | null`. The repository returns raw SQL rows cast to the model without explicit amount or date conversion, so JSON wire values follow driver behavior; a driver-returned `Date` serializes as a string.

| Method and path | Request and behavior | Success and errors |
|---|---|---|
| `GET /payments` | No query/body; reads all payments ordered by creation time. | `200` with `results: [payment]`, possibly empty; `401`/`403`. |
| `GET /payments/order/:order_uuid` | Order UUID must match UUID pattern. | `200` with `results: [payment]`; `400` invalid UUID; `401`/`403`; `404` payment missing. |
| `GET /payments/:uuid` | Payment UUID is passed to repository; handler does not validate UUID format. | `200` with `results: [payment]`; `401`/`403`; `404` missing payment. |
| `PATCH /payments/:uuid` | Payment UUID must match UUID pattern. JSON body has exactly one field, `status`, whose value must be the string `pending`, `paid`, `expired`, or `failed`. | `200` with updated payment array; `400` invalid UUID/body/field/status; `401`/`403`; `404` missing payment; `409` invalid transition/order compatibility. |

Status may remain unchanged. A changed status can transition only from `pending`. Marking a pending order's payment `paid` completes the order; `expired` cancels it. A cancelled order cannot become paid through this route, and a completed order cannot become expired. These updates run in a transaction and do not create a `user_packages` row or activate a subscription. The source updates local records and does not call a payment gateway.

## Watch histories

Sources: [router](../src/modules/watch-histories/watch-histories.router.ts), [handler](../src/modules/watch-histories/watch-histories.handler.ts), [service](../src/modules/watch-histories/watch-histories.service.ts), [repository](../src/modules/watch-histories/watch-histories.repository.ts), [model](../src/modules/watch-histories/watch-histories.model.ts), auth middleware, and user/content/movie/season/episode/watch-history migrations.

All endpoints require an authenticated admin or user and enforce ownership for non-admins. Path UUIDs must match a full UUID pattern. History result records contain `id: number`, `user_uuid: string`, `content_uuid: string`, `episode_id: number | null`, `progress_seconds: number`, computed `progress_percent: number`, `last_watched_at: Date`, `created_at: Date`, `updated_at: Date | null`, nested `content: { uuid: string, title: string, content_type: "movie" | "series" }`, and `episode: { id: number, season_id: number, title: string | null, episode_number: number } | null`. JSON serialization turns date values into strings. The repository's history reads join content without an `is_active` condition. The PUT write checks that the user and content exist and that the movie/series episode relationship is valid, but does not reject inactive content or episodes under inactive content.

| Method and path | Request and behavior | Success and errors |
|---|---|---|
| `GET /users/:user_uuid/watch-histories` | No body/query. Returns the user's rows ordered by `last_watched_at` descending, including histories for deactivated content. | `200` with `results: [history]`, possibly empty; `400` invalid UUID; `401`/`403` auth/ownership. |
| `GET /users/:user_uuid/watch-histories/:content_uuid` | No body/query; can return a history for deactivated content. | `200` with `results: [history]`; `400` invalid UUID; `401`/`403`; `404` history missing. |
| `PUT /users/:user_uuid/watch-histories/:content_uuid` | JSON body requires nonnegative integer `progress_seconds`; optional `episode_id` is a positive integer or `null`; no other fields allowed. Creates or updates the unique user/content row. | `200` with saved history array; `400` invalid body/field/progress/episode relationship; `401`/`403`; `404` missing user/content/movie details. |
| `DELETE /users/:user_uuid/watch-histories/:content_uuid` | No body; deletes matching history. | `200` without results; `400` invalid UUID; `401`/`403`; `404` history missing. |

For movies, `episode_id` must be omitted or `null`; for series it is required and must refer to an episode in that series. Progress is capped at the movie or episode duration. The row is unique per user/content, so a series history stores one current episode/progress entry for that series. The returned episode is `null` when no episode is attached.

## Source map

The route graph and shared behavior were checked against [app setup](../src/app.ts), [root router](../src/shared/routes/index.ts), [auth middleware](../src/middlewares/auth.middleware.ts), [upload middleware](../src/middlewares/upload.middleware.ts), [error middleware](../src/middlewares/error.middleware.ts), [response model](../src/shared/models/response.model.ts), and the relevant module files linked above. Schema claims were checked against the migrations in `src/shared/database/migrations`, including user/email-verification, content and relation, movie/series, package/order/payment, user-package, my-list, and watch-history tables.
