import db from "../../shared/config/knex";
import { ResultSetHeader } from "mysql2";
import { IUser } from "../users/users.model";

type QueryValue = string | number | Date | boolean | null;

export const getUsername = async (username: string): Promise<IUser[]> => {
  const query = `
    SELECT 
     id,
     uuid,
     username,
     password,
     role,
     is_active
    FROM users
    WHERE username = ?
    `;

  const values: QueryValue[] = [username];
  const [result] = await db.raw(query, values);
  return result as IUser[];
};

export const isUserActive = async (
  id: number,
  uuid: string,
): Promise<boolean> => {
  const query = `
    SELECT is_active
    FROM users
    WHERE id = ? AND uuid = ?
    LIMIT 1
  `;
  const [rows] = await db.raw(query, [id, uuid]);
  const [user] = rows as { is_active: number | boolean }[];

  return Number(user?.is_active) === 1;
};

export const register = async (
  username: string,
  hashedPassword: string,
): Promise<Omit<IUser, "password">> => {
  const query = `
    INSERT INTO users (username, password, role, is_verified)
    VALUES (?, ?, 'user', 0)
    `;
  const values: QueryValue[] = [username, hashedPassword];

  const [result] = await db.raw(query, values);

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
      created_at,
      updated_at
    FROM users
    WHERE id = ?
  `;

  const [rows] = await db.raw(selectQuery, [insertId]);
  const [user] = rows as Omit<IUser, "password">[];
  return user as Omit<IUser, "password">;
};

export const findExsistingUsername = async (
  username: string,
  excludeUuid?: string,
): Promise<Omit<IUser, "password">[]> => {
  const values: QueryValue[] = [username];

  let query = `
    SELECT
      id,
      uuid,
      username
    FROM users
    WHERE username = ?
  `;

  if (excludeUuid) {
    query += ` AND uuid != ?`;
    values.push(excludeUuid);
  }

  query += ` LIMIT 1`;

  const [rows] = await db.raw(query, values);

  return rows as Omit<IUser, "password">[];
};
