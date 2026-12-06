import { ResultSetHeader } from "mysql2";
import type { Knex } from "knex";
import db from "../../shared/config/knex";
import {
  IEmailVerification,
  IEmailVerificationBody,
} from "./email-verification.model";

type Executor = Knex | Knex.Transaction;

const selectColumns = `
  SELECT id, user_uuid, token_hash, expires_at, created_at
  FROM email_verifications
`;

export const insert = async (
  data: IEmailVerificationBody,
  trx?: Knex.Transaction,
): Promise<void> => {
  const executor: Executor = trx ?? db;
  await executor.raw(
    `INSERT INTO email_verifications (user_uuid, token_hash, expires_at)
     VALUES (?, ?, ?)`,
    [data.user_uuid, data.token_hash, data.expires_at],
  );
};

export const findByTokenHash = async (
  token_hash: string,
  trx?: Knex.Transaction,
  forUpdate = false,
): Promise<IEmailVerification | null> => {
  const executor: Executor = trx ?? db;
  const [rows] = await executor.raw(
    `${selectColumns} WHERE token_hash = ? LIMIT 1${forUpdate ? " FOR UPDATE" : ""}`,
    [token_hash],
  );
  const [record] = rows as IEmailVerification[];
  return record ?? null;
};

export const findByUserUuid = async (
  user_uuid: string,
  trx?: Knex.Transaction,
  forUpdate = false,
): Promise<IEmailVerification | null> => {
  const executor: Executor = trx ?? db;
  const [rows] = await executor.raw(
    `${selectColumns} WHERE user_uuid = ? LIMIT 1${forUpdate ? " FOR UPDATE" : ""}`,
    [user_uuid],
  );
  const [record] = rows as IEmailVerification[];
  return record ?? null;
};

export const deleteByUserUuid = async (
  user_uuid: string,
  trx?: Knex.Transaction,
): Promise<number> => {
  const executor: Executor = trx ?? db;
  const [result] = await executor.raw(
    "DELETE FROM email_verifications WHERE user_uuid = ?",
    [user_uuid],
  );
  return (result as ResultSetHeader).affectedRows;
};

export const deleteByTokenHash = async (
  token_hash: string,
  trx?: Knex.Transaction,
): Promise<number> => {
  const executor: Executor = trx ?? db;
  const [result] = await executor.raw(
    "DELETE FROM email_verifications WHERE token_hash = ?",
    [token_hash],
  );
  return (result as ResultSetHeader).affectedRows;
};
