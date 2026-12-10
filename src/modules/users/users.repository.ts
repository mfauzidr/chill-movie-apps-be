import db from "../../shared/config/knex";
import { ResultSetHeader } from "mysql2";
import type { Knex } from "knex";
import {
  IUser,
  IUserBody,
  IUserListOptions,
  IUserListResult,
  UserSortField,
} from "./users.model";

type QueryValue = string | number | Date | boolean | null;

interface UserEmailVerificationState {
  uuid: string;
  email: string | null;
  is_verified: number | boolean;
}

const allowedCreateColumns: (keyof IUserBody)[] = [
  "username",
  "email",
  "password",
  "role",
  "image",
  "is_active",
];
const allowedUpdateColumns: (keyof IUserBody)[] = [
  "username",
  "email",
  "password",
  "role",
  "image",
  "is_active",
];

const userColumns = `
        SELECT
            id,
            uuid,
            username,
            email,
            role,
            image,
            is_active,
            is_verified,
            created_at,
            updated_at
    `;

const userSortColumns: Record<UserSortField, string> = {
  username: "username",
  created_at: "created_at",
};

type UserQueryValue = string | number | boolean;

const readCount = async (query: string, values: UserQueryValue[]) => {
  const [rows] = await db.raw(query, values);
  return Number((rows as Array<{ count: number | string }>)[0]?.count ?? 0);
};

export const findAll = async (
  options: IUserListOptions,
): Promise<IUserListResult> => {
  const conditions: string[] = [];
  const values: UserQueryValue[] = [];

  if (options.role !== undefined) {
    conditions.push("role = ?");
    values.push(options.role);
  }
  if (options.is_active !== undefined) {
    conditions.push("is_active = ?");
    values.push(options.is_active);
  }
  if (options.is_verified !== undefined) {
    conditions.push("is_verified = ?");
    values.push(options.is_verified);
  }
  if (options.search !== undefined) {
    conditions.push("(username LIKE ? ESCAPE '!' OR email LIKE ? ESCAPE '!')");
    const searchPattern = "%" + options.search.replace(/[!%_]/g, "!$&") + "%";
    values.push(searchPattern, searchPattern);
  }

  const whereClause = conditions.length
    ? ` WHERE ${conditions.join(" AND ")}`
    : "";
  const orderBy = options.sort_by
    ? `${userSortColumns[options.sort_by]} ${options.sort_order.toUpperCase()}, id ASC`
    : "id ASC";
  const [total_count, filtered_count, result] = await Promise.all([
    readCount("SELECT COUNT(*) AS count FROM users", []),
    readCount(`SELECT COUNT(*) AS count FROM users${whereClause}`, values),
    db.raw(
      `${userColumns} FROM users${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...values, options.limit, (options.page - 1) * options.limit],
    ),
  ]);
  const [rows] = result;

  return {
    records: rows as Omit<IUser, "password">[],
    total_count,
    filtered_count,
    current_page: options.page,
    per_page: options.limit,
    total_pages:
      filtered_count === 0 ? 0 : Math.ceil(filtered_count / options.limit),
  };
};

export const findByUuid = async (
  uuid: string,
  trx?: Knex.Transaction,
  forUpdate = false,
): Promise<Omit<IUser, "password">[]> => {
  const values = [uuid];
  const query = `
        SELECT
            id,
            uuid,
            username,
            email,
            role,
            image,
            is_active,
            is_verified,
            created_at,
            updated_at
        FROM users
        WHERE uuid = ?${forUpdate ? " FOR UPDATE" : ""}
    `;

  const executor = trx ?? db;
  const [rows] = await executor.raw(query, values);

  return rows as Omit<IUser, "password">[];
};

export const findEmailVerificationStateForUpdate = async (
  uuid: string,
  trx: Knex.Transaction,
): Promise<UserEmailVerificationState | null> => {
  const [rows] = await trx.raw(
    "SELECT uuid, email, is_verified FROM users WHERE uuid = ? FOR UPDATE",
    [uuid],
  );
  const [user] = rows as UserEmailVerificationState[];
  return user ?? null;
};

export const markEmailVerified = async (
  uuid: string,
  trx: Knex.Transaction,
): Promise<void> => {
  await trx.raw(
    "UPDATE users SET is_verified = 1, updated_at = NOW() WHERE uuid = ?",
    [uuid],
  );
};

export const insert = async (
  data: IUserBody,
  trx?: Knex.Transaction,
): Promise<Omit<IUser, "password">[]> => {
  const columns: string[] = [];
  const values: QueryValue[] = [];

  for (const [key, value] of Object.entries(data)) {
    if (!allowedCreateColumns.includes(key as keyof IUserBody)) {
      continue;
    }

    columns.push(`\`${key}\``);
    values.push(value);
  }

  if (columns.length === 0) {
    throw new Error("No valid fields provided for insert");
  }

  const placeholders = values.map(() => "?").join(", ");

  const insertQuery = `
    INSERT INTO users (${columns.join(", ")}, is_verified)
    VALUES (${placeholders}, 0)
  `;

  const executor = trx ?? db;
  const [result] = await executor.raw(insertQuery, values);
  const { insertId } = result as ResultSetHeader;

  const selectQuery = `
    SELECT
      id,
      uuid,
      username,
      email,
      role,
      image,
      is_active,
      is_verified,
      created_at,
      updated_at
    FROM users
    WHERE id = ?
  `;

  const [rows] = await executor.raw(selectQuery, [insertId]);

  return rows as Omit<IUser, "password">[];
};

export const update = async (
  uuid: string,
  data: Partial<IUserBody>,
  trx?: Knex.Transaction,
  resetVerification = false,
): Promise<Omit<IUser, "password">[]> => {
  const columns: string[] = [];
  const values: QueryValue[] = [];

  for (const [key, value] of Object.entries(data)) {
    if (!allowedUpdateColumns.includes(key as keyof IUserBody)) {
      continue;
    }

    values.push(value);
    columns.push(`\`${key}\` = ?`);
  }

  if (columns.length === 0) {
    throw new Error("No valid fields provided for update");
  }

  const verificationReset = resetVerification ? ", is_verified = 0" : "";
  const updateQuery = `
    UPDATE users
    SET
      ${columns.join(", ")},
      updated_at = NOW()${verificationReset}
    WHERE uuid = ?
  `;

  values.push(uuid);

  const executor = trx ?? db;
  await executor.raw(updateQuery, values);

  const selectQuery = `
    SELECT
      id,
      uuid,
      username,
      email,
      role,
      image,
      is_active,
      is_verified,
      created_at,
      updated_at
    FROM users
    WHERE uuid = ?
  `;

  const [rows] = await executor.raw(selectQuery, [uuid]);

  return rows as Omit<IUser, "password">[];
};

export const deleteUser = async (
  uuid: string,
  trx?: Knex.Transaction,
): Promise<number> => {
  const query = `
    DELETE FROM users
    WHERE uuid = ?
  `;

  const executor = trx ?? db;
  const [result] = await executor.raw(query, [uuid]);
  const { affectedRows } = result as ResultSetHeader;

  return affectedRows;
};

export const findExistingEmail = async (
  email: string,
  excludeUuid?: string,
): Promise<Omit<IUser, "password">[]> => {
  const values: QueryValue[] = [email];

  let query = `
    SELECT
      id,
      uuid,
      email
    FROM users
    WHERE email = ?
  `;

  if (excludeUuid) {
    query += ` AND uuid != ?`;
    values.push(excludeUuid);
  }

  query += ` LIMIT 1`;

  const [rows] = await db.raw(query, values);

  return rows as Omit<IUser, "password">[];
};
