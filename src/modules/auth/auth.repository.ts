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
     role
    FROM users
    WHERE username = ?
    `;

  const values: QueryValue[] = [username];
  const [result] = await db.raw(query, values);
  return result as IUser[];
};

export const register = async (
  username: string,
  hashedPassword: string,
): Promise<IUser> => {
  const query = `
    INSERT INTO users (username, password, role)
    VALUES (?, ?, 'user')
    `;
  const values: QueryValue[] = [username, hashedPassword];

  const [result] = await db.raw(query, values);

  const { insertId } = result as ResultSetHeader;

  const selectQuery = `
    SELECT
      username,
      role
    FROM users
    WHERE id = ?
  `;

  const user = await db.raw(selectQuery, [insertId]);
  return user as IUser;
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