import { ResultSetHeader } from "mysql2";
import db from "../../shared/config/knex";
import { AppError } from "../../shared/helper/appError";
import { ISeason, ISeasonBody } from "./seasons.model";

const select =
  "SELECT id, content_uuid, name, created_at, updated_at FROM seasons";
export const findAllByContent = async (uuid: string): Promise<ISeason[]> => {
  const [rows] = await db.raw(
    `SELECT s.id, s.content_uuid, s.name, s.created_at, s.updated_at
     FROM seasons s INNER JOIN contents c ON c.uuid = s.content_uuid
     WHERE s.content_uuid = ? AND c.is_active = 1 ORDER BY s.id`,
    [uuid],
  );
  return rows as ISeason[];
};
export const findById = async (
  id: number,
  includeInactive = false,
): Promise<ISeason[]> => {
  const activeCondition = includeInactive ? "" : " AND c.is_active = 1";
  const [rows] = await db.raw(
    `SELECT s.id, s.content_uuid, s.name, s.created_at, s.updated_at
     FROM seasons s INNER JOIN contents c ON c.uuid = s.content_uuid
     WHERE s.id = ?${activeCondition}`,
    [id],
  );
  return rows as ISeason[];
};
export const contentIsSeries = async (uuid: string): Promise<boolean> => {
  const [rows] = await db.raw(
    "SELECT 1 FROM contents WHERE uuid = ? AND content_type = 'series'",
    [uuid],
  );
  return (rows as unknown[]).length > 0;
};
export const insert = async (
  uuid: string,
  data: ISeasonBody,
): Promise<ISeason[]> =>
  db.transaction(async (trx) => {
    const [rows] = await trx.raw(
      "SELECT content_type FROM contents WHERE uuid = ? FOR UPDATE",
      [uuid],
    );
    const content = (rows as Array<{ content_type: string }>)[0];
    if (!content) throw new AppError("NOT_FOUND", "Content Not Found", 404);
    if (content.content_type !== "series")
      throw new AppError(
        "INVALID_CONTENT_TYPE",
        "Seasons can only belong to series content",
        400,
      );
    const [result] = await trx.raw(
      "INSERT INTO seasons (content_uuid, name) VALUES (?, ?)",
      [uuid, data.name],
    );
    const id = (result as ResultSetHeader).insertId;
    const [created] = await trx.raw(`${select} WHERE id = ?`, [id]);
    return created as ISeason[];
  });
export const update = async (
  id: number,
  data: ISeasonBody,
): Promise<ISeason[]> => {
  await db.raw("UPDATE seasons SET name = ?, updated_at = NOW() WHERE id = ?", [
    data.name,
    id,
  ]);
  return findById(id, true);
};
export const deleteById = async (id: number): Promise<number> => {
  const [result] = await db.raw("DELETE FROM seasons WHERE id = ?", [id]);
  return (result as ResultSetHeader).affectedRows;
};
